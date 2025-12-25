
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { authenticateApiKey, consumeCredits } from '@/lib/api-auth';
import { storageService } from '@/lib/storage/storage.service';
import path from 'path';
import { extractAudioFromBuffer } from '@/lib/media/audio-extractor';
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
    const sourceVideoId = formData.get('source_video_id') as string;
    const numClips = parseInt(formData.get('num_clips') as string) || 3;
    const targetAspectRatio = formData.get('aspect_ratio') as string || '9:16'; // Target output format
    // const webhookUrl = formData.get('webhook_url') as string; // Unused for now

    // Optional client overrides
    const clientDuration = formData.get('duration') ? parseFloat(formData.get('duration') as string) : null;

    let sourceVideo = null;
    let fileSize = 0;
    let fileType = "";
    let fileName = "";

    // Validate Input Source
    if (sourceVideoId) {
      sourceVideo = await prisma.video.findUnique({
        where: { id: sourceVideoId }
      });

      if (!sourceVideo) return NextResponse.json({ error: 'Source video not found' }, { status: 404 });
      if (sourceVideo.userId !== userId) return NextResponse.json({ error: 'Unauthorized access to source video' }, { status: 403 });

      fileSize = sourceVideo.fileSize;
      fileName = sourceVideo.title;
      // Assume type based on extension or generic
      fileType = 'video/mp4';
    } else {
      if (!file) return NextResponse.json({ error: 'Missing file' }, { status: 400 });
      // Support video/audio. 
      if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
        return NextResponse.json({ error: 'Invalid file type. Video or Audio required.' }, { status: 400 });
      }
      fileSize = file.size;
      fileType = file.type;
      fileName = file.name;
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

    if (fileSize > maxFileSize) {
      return NextResponse.json({ error: `File size exceeds limit (${Math.round(maxFileSize / 1024 / 1024)}MB)` }, { status: 400 });
    }

    // Use reported duration (client or source) or estimate
    const reportedDuration = sourceVideo ? sourceVideo.duration : clientDuration;
    const estimatedDurationSeconds = reportedDuration || Math.max(60, fileSize / (1024 * 1024));
    const estimatedMinutes = Math.ceil(estimatedDurationSeconds / 60);

    if (estimatedMinutes > minutesAllowed) {
      return NextResponse.json({ error: `Duration exceeds limit (${minutesAllowed} mins)` }, { status: 400 });
    }

    // Calculate Credits
    const uploadCredits = estimatedMinutes * API_CREDIT_COSTS.VIDEO_UPLOAD_PER_MINUTE;
    const clipsCredits = numClips * estimatedMinutes * API_CREDIT_COSTS.CLIP_GENERATION_PER_MINUTE;
    // If reusing video, maybe skip upload credits? For now charge full to include "processing" cost.
    // Optimization: Could discount uploadCredits if sourceVideoId is present.
    let totalCreditsRequired = uploadCredits + clipsCredits;

    // --- 3a. Parameter Parsing (Consolidated) ---
    // Framing & Cropping
    const framingMode = formData.get('framing_mode') as string || 'AUTO_CROP';
    const cropMode = formData.get('crop_mode') as string || 'dynamic';
    const cropAlignment = formData.get('crop_alignment') as string || 'center';
    const frameAnalysisIntervalStr = formData.get('frame_analysis_interval') as string;
    const smartFpsStr = formData.get('smart_fps') as string;
    const framingConfigStr = formData.get('framing_config') as string;

    // Quality & Rendering
    const renderQuality = formData.get('render_quality') as string || 'STANDARD'; // 'STANDARD' | 'HIGH'
    const qualityPreset = formData.get('quality_preset') as string;
    const targetFpsStr = formData.get('target_fps') as string;
    const targetResStr = formData.get('target_res') as string;
    const autoCaptionStr = formData.get('auto_caption') as string;
    const autoCaption = autoCaptionStr === 'true';
    const templateId = formData.get('template_id') as string;

    // Clip Durations
    const minClipDurationStr = formData.get('min_clip_duration') as string;
    const maxClipDurationStr = formData.get('max_clip_duration') as string;
    const minClipDuration = minClipDurationStr ? parseInt(minClipDurationStr) : 15;
    const maxClipDuration = maxClipDurationStr ? parseInt(maxClipDurationStr) : 300;

    // Language Settings (user override for auto-detect)
    const languageOverride = formData.get('language') as string; // null or 'en', 'ar', 'ur', etc.
    const scriptTypeOverride = formData.get('script_type') as string; // null, 'native', 'roman', 'both'
    const textDirectionOverride = formData.get('text_direction') as string; // null, 'ltr', 'rtl'

    // Derived Values
    const frameAnalysisInterval = frameAnalysisIntervalStr ? parseFloat(frameAnalysisIntervalStr) : 4;
    const smartFps = smartFpsStr ? parseFloat(smartFpsStr) : 1.0;

    let framingConfig = null;
    if (framingConfigStr) {
      try {
        framingConfig = JSON.parse(framingConfigStr);
      } catch (e) {
        console.warn('Invalid framing_config JSON, using default');
      }
    }

    let crf = 18; // Default Quality
    if (qualityPreset === 'fast') crf = 28;
    else if (qualityPreset === 'balanced') crf = 23;

    const targetFps = (targetFpsStr && targetFpsStr !== 'original') ? parseInt(targetFpsStr) : null;
    const targetHeight = (targetResStr && targetResStr !== 'original') ? parseInt(targetResStr) : null;

    // --- 3b. Credit Calculation ---
    // Base Multiplier from Framing
    let processingMultiplier = 1.0;

    if (framingMode === 'PRESERVE_FRAME') {
      processingMultiplier = 1.0;
    } else if (framingMode === 'SMART_FRAMING') {
      if (smartFps <= 0.2) processingMultiplier = 1.5;
      else if (smartFps <= 1.0) processingMultiplier = 2.0;
      else processingMultiplier = 3.0;
    } else {
      // AUTO_CROP
      if (cropMode === 'dynamic') {
        processingMultiplier = frameAnalysisInterval > 0 ? 1.5 : 2.0;
      }
    }

    // Apply High Quality Multiplier
    if (renderQuality === 'HIGH') {
      // Fetch dynamic multiplier from Feature Registry
      const hqFeature = await prisma.feature.findUnique({
        where: { key: 'high_quality_captions' },
        include: { planFeatures: { where: { planId: userWithLimits.subscription?.planId ?? undefined } } }

      });

      let hqMultiplier = 2.0; // Default fallback

      const planFeature = hqFeature?.planFeatures[0];

      if (!planFeature || !planFeature.enabled) {
        return NextResponse.json({ error: 'Feature Restricted', details: 'High Quality Captions require a higher tier plan.' }, { status: 403 });
      }

      if (planFeature && planFeature.config && typeof planFeature.config === 'object') {
        // @ts-ignore
        if (planFeature.config.creditMultiplier) {
          // @ts-ignore
          hqMultiplier = parseFloat(planFeature.config.creditMultiplier);
        }
      }

      processingMultiplier *= hqMultiplier;
    }

    totalCreditsRequired = Math.ceil(totalCreditsRequired * processingMultiplier);

    // Check Balance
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

    // ... (Existing parsing logic for Quality Settings - moved up or kept, but carefully merged)
    // Note: I am replacing a huge chunk, so correct context is vital.

    // --- 4. Database Record Creation (Start Transaction) ---
    const processingJob = await prisma.$transaction(async (tx) => {
      const video = await tx.video.create({
        data: {
          userId,
          title: fileName,
          description: `API upload - ${numClips} clips requested`,
          originalUrl: sourceVideo ? sourceVideo.originalUrl : '',
          uploadPath: sourceVideo ? sourceVideo.uploadPath : '',
          duration: Math.round(estimatedDurationSeconds),
          fileSize: fileSize,
          status: 'QUEUED', // Start as QUEUED
          aspectRatio: sourceVideo?.aspectRatio || targetAspectRatio, // Preserve source aspect ratio
          numClipsRequested: numClips,
          creditsDeducted: totalCreditsRequired,
          crf: crf,
          targetFps: targetFps,
          targetHeight: targetHeight,
          withCaptions: autoCaption,
          templateId: templateId,
          minClipDuration: minClipDuration,
          maxClipDuration: maxClipDuration,
          cropMode: cropMode,
          cropAlignment: cropAlignment,
          frameAnalysisInterval: frameAnalysisInterval,
          framingMode: framingMode,
          framingConfig: framingConfig,
          smartFps: smartFps,
          renderQuality: renderQuality,
          // Language settings (user override)
          language: languageOverride || null,
          scriptType: scriptTypeOverride || 'native',
          textDirection: textDirectionOverride || 'auto'
        } as any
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

    // --- 5. Internal Processing (Background Trigger) ---
    // Fire and forget - Do NOT await!
    (async () => {
      try {
        console.log(`[Pipeline] Starting pipeline for job ${processingJob.id}`);

        // A. File Upload (if needed)
        let uploadResultVideo = { url: sourceVideo ? sourceVideo.originalUrl : '', key: sourceVideo ? sourceVideo.uploadPath : '' };
        const buffer = (!sourceVideo && file) ? Buffer.from(await file.arrayBuffer()) : null;
        const timestamp = Date.now();
        const cleanName = fileName.replace(/[^a-zA-Z0-9.]/g, '_');

        if (!sourceVideo && file && buffer) {
          // Update Status
          await prisma.video.update({ where: { id: processingJob.id }, data: { status: 'UPLOADING' } });

          const provider = await storageService.getProvider();
          const storagePathVideo = `uploads/${userId}/${timestamp}-${cleanName}`;
          uploadResultVideo = await provider.upload(buffer, storagePathVideo, file.type);

          await prisma.video.update({
            where: { id: processingJob.id },
            data: {
              status: 'UPLOADED',
              originalUrl: uploadResultVideo.url,
              uploadPath: uploadResultVideo.key
            }
          });
        }

        // B. Audio Extraction
        let audioUrl = uploadResultVideo.url;

        // Only extract if we think we have video content
        if (fileType.startsWith('video/')) {

          await prisma.video.update({
            where: { id: processingJob.id },
            data: {
              status: 'EXTRACTING_AUDIO',
              // @ts-ignore
              audioUrl: audioUrl
            }
          });
          console.log('[Pipeline] Extracting audio...');

          try {
            if (buffer) {
              const audioBuffer = await extractAudioFromBuffer(buffer);
              const audioName = `audio-${timestamp}-${cleanName}.mp3`;
              const storagePathAudio = `uploads/${userId}/audio/${audioName}`;
              const provider = await storageService.getProvider();
              const result = await provider.upload(audioBuffer, storagePathAudio, 'audio/mpeg');
              audioUrl = result.url;

              // Update with actual extracted URL
              await prisma.video.update({
                where: { id: processingJob.id },
                // @ts-ignore
                data: { audioUrl: audioUrl }
              });
            } else {
              console.log('[Pipeline] Video reuse: Using original URL (skipping local extract for now)');
              await prisma.video.update({
                where: { id: processingJob.id },
                // @ts-ignore
                data: { audioUrl: uploadResultVideo.url }
              });
            }
          } catch (e) {
            console.error("Audio extraction failed", e);
            // Continue with video URL
          }
        }

        // C. Transcription Phase
        await prisma.video.update({ where: { id: processingJob.id }, data: { status: 'TRANSCRIBING' } });

        // Prepare Audio Input (Data URI if local or localhost)
        let audioInput = audioUrl;

        // Check if URL is effectively local (relative path or localhost)
        const isLocalUrl = !audioUrl.startsWith('http') || audioUrl.includes('localhost') || audioUrl.includes('127.0.0.1');

        if (audioUrl && isLocalUrl && !audioUrl.startsWith('data:')) {
          try {
            console.log(`[Pipeline] Converting local audio ${audioUrl} to Data URI for external provider...`);
            const fs = require('fs');
            // Extract relative path if it contains domain
            const relativePath = audioUrl.replace(/^https?:\/\/[^\/]+/, '');
            // Try public folder first
            let audioPath = path.join(process.cwd(), 'public', relativePath);

            // If not in public, maybe it's in a storage volume? (For now assume public/uploads)
            if (!fs.existsSync(audioPath) && relativePath.startsWith('/uploads')) {
              // Try direct if cwd is root
              audioPath = path.join(process.cwd(), relativePath);
            }

            if (fs.existsSync(audioPath)) {
              const audioData = fs.readFileSync(audioPath);
              // Detect mime
              const mime = audioPath.endsWith('.mp4') ? 'video/mp4' : 'audio/mpeg';
              const b64 = audioData.toString('base64');
              audioInput = `data:${mime};base64,${b64}`;
              console.log(`[Pipeline] Data URI prepared (Length: ${audioInput.length})`);
            } else {
              console.warn(`[Pipeline] Could not find local file at ${audioPath}`);
              console.warn(`[Pipeline] CWD: ${process.cwd()}, Relative: ${relativePath}`);
              throw new Error(`Local audio file not found at ${audioPath}. Upload failed or path mismatch.`);
            }
          } catch (e) {
            console.error("Data URI conversion failed", e);
            throw e; // Re-throw to stop pipeline
          }
        }

        const result = await executePipelineStep('LONG_TO_SHORT', 'transcription', { audioUrl: audioInput });

        let externalJobId = null;
        let statusPrefix = '';

        if (result && result.request_id) {
          externalJobId = result.request_id;
          if (result.provider === 'FAL_AI') statusPrefix = 'FAL:';
          else statusPrefix = 'REPLICATE:';
        }

        if (externalJobId) {
          await prisma.video.update({
            where: { id: processingJob.id },
            data: {
              externalJobId: statusPrefix + externalJobId
              // Status remains TRANSCRIBING so UI shows correct step
            }
          });
        } else {
          console.error("No External Job ID returned");
          await prisma.video.update({ where: { id: processingJob.id }, data: { status: 'FAILED' } });
        }

      } catch (err: any) {
        console.error("Background Processing Failed:", err);
        await prisma.video.update({
          where: { id: processingJob.id },
          data: {
            status: 'FAILED',
            error: err.message || 'Unknown processing error'
          }
        });
      }
    })();

    // RETURN IMMEDIATELY
    return NextResponse.json({
      success: true,
      message: `Video processing started`,
      data: {
        processingId: processingJob.id,
        status: 'QUEUED',
        statusEndpoint: `/api/v1/videos/${processingJob.id}/status`,
      }
    }, { status: 202 });

  } catch (error: any) {
    console.error('Processing Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Error' }, { status: 500 });
  }
}