
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { authenticateApiKey, consumeCredits } from '@/lib/api-auth';
import { storageService } from '@/lib/storage/storage.service';
import Replicate from 'replicate';
import path from 'path';
import { extractAudioFromBuffer } from '@/lib/media/audio-extractor';
import { fal } from '@/lib/ai/fal';
import { executePipelineStep } from '@/lib/pipelines/runner';

// Credit costs
const API_CREDIT_COSTS = {
  VIDEO_UPLOAD_PER_MINUTE: 10,
  CLIP_GENERATION_PER_MINUTE: 3,
  STATUS_CHECK: 0.1,
  WEBHOOK_DELIVERY: 1
};

export async function POST(request: NextRequest) {
  try {
    // --- 1. Authentication ---
    let clientData = null;
    let apiKeyData = null;
    let userId = null;

    const authResult = await authenticateApiKey(request);
    if (authResult.success) {
      clientData = authResult.client;
      apiKeyData = authResult.apiKey;
      userId = clientData.userId;
    } else {
      const session = await auth();
      if (session?.user?.id) {
        userId = session.user.id;
      } else {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    // --- 2. Input Parsing ---
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const numClips = parseInt(formData.get('num_clips') as string) || 3;
    const aspectRatio = formData.get('aspect_ratio') as string || '9:16';
    const webhookUrl = formData.get('webhook_url') as string;

    // Optional client overrides
    const clientDuration = formData.get('duration') ? parseFloat(formData.get('duration') as string) : null;

    // Validate File
    if (!file) return NextResponse.json({ error: 'Missing file' }, { status: 400 });
    // Support video/audio. 
    if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
      return NextResponse.json({ error: 'Invalid file type. Video or Audio required.' }, { status: 400 });
    }

    // --- 3. Limits & Credits Check ---
    const userWithLimits = await prisma.user.findUnique({
      where: { id: userId },
      include: { subscription: { include: { subscriptionPlan: true } } }
    });

    if (!userWithLimits) return NextResponse.json({ error: 'User not found' }, { status: 401 });

    let maxFileSize = 100 * 1024 * 1024;
    let minutesAllowed = 5;
    let maxConcurrent = 2;

    if (userWithLimits?.subscription?.subscriptionPlan) {
      const plan = userWithLimits.subscription.subscriptionPlan;
      maxFileSize = plan.maxFileSize * 1024 * 1024;
      minutesAllowed = plan.minutesAllowed;
      maxConcurrent = plan.maxConcurrentRequests + (userWithLimits.maxConcurrentRequests || 0);
    }

    if (file.size > maxFileSize) {
      return NextResponse.json({ error: `File size exceeds limit (${Math.round(maxFileSize / 1024 / 1024)}MB)` }, { status: 400 });
    }

    const estimatedDurationSeconds = clientDuration || Math.max(60, file.size / (1024 * 1024));
    const estimatedMinutes = Math.ceil(estimatedDurationSeconds / 60);

    if (estimatedMinutes > minutesAllowed) {
      return NextResponse.json({ error: `Duration exceeds limit (${minutesAllowed} mins)` }, { status: 400 });
    }

    // Calculate Credits
    const uploadCredits = estimatedMinutes * API_CREDIT_COSTS.VIDEO_UPLOAD_PER_MINUTE;
    const clipsCredits = numClips * estimatedMinutes * API_CREDIT_COSTS.CLIP_GENERATION_PER_MINUTE;
    const totalCreditsRequired = uploadCredits + clipsCredits;

    if (clientData && clientData.creditBalance < totalCreditsRequired) {
      return NextResponse.json({ error: 'Insufficient credits', details: { required: totalCreditsRequired, available: clientData.creditBalance } }, { status: 402 });
    }

    // Check Concurrent
    const activeJobsCount = await prisma.video.count({
      where: {
        userId,
        status: { in: ['UPLOADING', 'PROCESSING'] }
      }
    });

    if (activeJobsCount >= maxConcurrent) {
      return NextResponse.json({ error: 'Concurrent limit reached' }, { status: 429 });
    }

    // Parse Quality Settings
    const qualityPreset = formData.get('quality_preset') as string;
    const targetFpsStr = formData.get('target_fps') as string;
    const targetResStr = formData.get('target_res') as string;

    let crf = 18; // Default Quality
    if (qualityPreset === 'fast') crf = 28;
    else if (qualityPreset === 'balanced') crf = 23;

    const targetFps = (targetFpsStr && targetFpsStr !== 'original') ? parseInt(targetFpsStr) : null;
    const targetHeight = (targetResStr && targetResStr !== 'original') ? parseInt(targetResStr) : null;

    // --- 4. Database Record Creation (Start Transaction) ---
    const processingJob = await prisma.$transaction(async (tx) => {
      const video = await tx.video.create({
        data: {
          userId,
          title: file.name,
          description: `API upload - ${numClips} clips requested`,
          originalUrl: '',
          uploadPath: '',
          duration: Math.round(estimatedDurationSeconds),
          fileSize: file.size,
          status: 'UPLOADING',
          aspectRatio,
          numClipsRequested: numClips,
          creditsDeducted: totalCreditsRequired,
          crf: crf,
          targetFps: targetFps,
          targetHeight: targetHeight
        }
      });

      if (clientData) {
        await consumeCredits(clientData.id, totalCreditsRequired, `Video processing: ${file.name}`, { endpoint: '/api/v1/videos/process', videoId: video.id });
        // Log usage
        await tx.apiUsage.create({
          data: {
            clientId: clientData.id, apiKeyId: apiKeyData?.id, endpoint: '/api/v1/videos/process', method: 'POST', creditsConsumed: totalCreditsRequired, requestPayloadSize: file.size, statusCode: 202, videoId: video.id,
            ipAddress: request.headers.get('x-forwarded-for') || 'unknown', userAgent: request.headers.get('user-agent') || 'unknown'
          }
        });
      }
      return video;
    });

    // --- 5. Internal Processing (Dynamic Pipeline) ---
    console.log(`[Pipeline] Starting pipeline for job ${processingJob.id}`);

    // A. Read configuration
    const pipelineName = 'LONG_TO_SHORT'; // Hardcoded for this endpoint context
    const pipelineConfig = await prisma.featurePipeline.findUnique({
      where: { featureKey: pipelineName }
    });

    // Default Steps if config missing
    let extractAudio = true;
    let sttProviderId = 'REPLICATE'; // Default fallback

    if (pipelineConfig?.config) {
      // @ts-ignore
      const steps = pipelineConfig.config.steps || [];

      // Check Audio Extraction
      const audioStep = steps.find((s: any) => s.id === 'audio_extraction');
      if (audioStep && audioStep.source !== 'BUILT_IN') {
        extractAudio = false; // Maybe if EXTERNAL_API, the API handles it? Assume BUILT_IN is native.
      }

      // Check Transcription Provider
      const sttStep = steps.find((s: any) => s.id === 'transcription');
      if (sttStep && sttStep.config?.providerId) {
        sttProviderId = sttStep.config.providerId;
        if (sttProviderId === 'SYSTEM_DEFAULT') {
          // Actually should check AppSettings here, but let's default to FAL if configured
          sttProviderId = 'FAL_AI';
        }
      }
    }

    // B. File Handling & Upload
    const buffer = Buffer.from(await file.arrayBuffer());
    const provider = await storageService.getProvider();
    const timestamp = Date.now();
    const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');

    // Upload ORIGINAL video
    const storagePathVideo = `uploads/${userId}/${timestamp}-${cleanName}`;
    const uploadResultVideo = await provider.upload(buffer, storagePathVideo, file.type);

    await prisma.video.update({
      where: { id: processingJob.id },
      data: {
        status: 'UPLOADED',
        originalUrl: uploadResultVideo.url,
        uploadPath: uploadResultVideo.key
      }
    });

    // C. Audio Extraction (Step 1)
    let audioUrl = uploadResultVideo.url; // Default to video url if no extraction

    if (extractAudio && file.type.startsWith('video/')) {
      try {
        console.log('[Pipeline] Extracting audio...');
        const audioBuffer = await extractAudioFromBuffer(buffer);
        const audioName = `audio-${timestamp}-${cleanName}.mp3`;
        const storagePathAudio = `uploads/${userId}/audio/${audioName}`;

        // Upload Audio
        const uploadResultAudio = await provider.upload(audioBuffer, storagePathAudio, 'audio/mpeg');
        audioUrl = uploadResultAudio.url;
        console.log('[Pipeline] Audio extracted and uploaded:', audioUrl);
      } catch (e) {
        console.error('[Pipeline] Audio extraction failed, falling back to video URL:', e);
        // Proceed with video URL
      }
    }

    // D. Transcription (Step 2)
    let externalJobId = null;
    let statusPrefix = '';

    // Prepare Audio Input for API (Replicate needs public URL or Data URI)
    // If we have a local upload URL (starts with /uploads), Replicate can't reach it.
    // So we use Data URI if possible, or the URL if it's external (e.g. S3/R2 in future).
    let audioInput = audioUrl;

    // If we extracted audio locally, we have the buffer. Let's use it for Data URI to be safe.
    // However, the buffer variable is inside the try block above. 
    // Let's re-read the file if needed or better, refactor slightly.
    // Actually, simple fix: check if URL is local path.
    if (audioUrl && !audioUrl.startsWith('http') && !audioUrl.startsWith('data:')) {
      // It's a relative path. We need to Convert to Data URI.
      // We can re-read the audio file we just saved.
      try {
        const fs = require('fs');
        const audioPath = path.join(process.cwd(), 'public', audioUrl); // Assuming local-upload puts it in public/
        if (fs.existsSync(audioPath)) {
          const audioData = fs.readFileSync(audioPath);
          const b64 = audioData.toString('base64');
          audioInput = `data:audio/mp3;base64,${b64}`;
          console.log("[Pipeline] Converted local audio to Data URI for API.");
        }
      } catch (e) {
        console.error("Failed to convert local audio to Data URI:", e);
      }
    }

    console.log(`[Pipeline] Starting Transcription via Runner...`);

    try {
      // Use the centralized runner which handles API Keys from DB correctly
      const result = await executePipelineStep('LONG_TO_SHORT', 'transcription', {
        audioUrl: audioInput // Pass the Data URI or Public URL
      });

      // Parse Result
      if (result && result.request_id) {
        externalJobId = result.request_id;
        // Determine prefix based on provider return
        if (result.provider === 'FAL_AI' || (sttProviderId && sttProviderId.includes('FAL'))) {
          statusPrefix = 'FAL:';
        } else {
          statusPrefix = 'REPLICATE:';
        }
      } else if (result && result.text) {
        // Immediate result (unlikely for async STT but possible for mock/small)
        // We might need to store it immediately, but for consistency we usually wait for polling
        console.log("Got immediate transcription result?");
      }

    } catch (e: any) {
      console.error("Transcription Start Failed:", e);
      return NextResponse.json({ error: `Transcription Failed: ${e.message}` }, { status: 500 });
    }

    if (!externalJobId) {
      return NextResponse.json({ error: "Failed to start transcription job (No Job ID returned)" }, { status: 500 });
    }

    // Update DB with Job ID
    await prisma.video.update({
      where: { id: processingJob.id },
      data: {
        status: 'PROCESSING',
        externalJobId: statusPrefix + externalJobId
      }
    });

    return NextResponse.json({
      success: true,
      message: `Video processing started (${sttProviderId})`,
      data: {
        processingId: processingJob.id,
        externalJobId: externalJobId,
        provider: sttProviderId,
        status: 'PROCESSING',
        statusEndpoint: `/api/v1/videos/${processingJob.id}/status`,
      }
    }, { status: 202 });

  } catch (error: any) {
    console.error('Processing Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Error' }, { status: 500 });
  }
}