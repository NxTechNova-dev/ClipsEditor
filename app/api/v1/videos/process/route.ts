import { writeFile } from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { authenticateApiKey, consumeCredits } from '@/lib/api-auth';
import { calculateInputCredits } from '@/lib/credits';

// Credit costs for API usage
const API_CREDIT_COSTS = {
  VIDEO_UPLOAD_PER_MINUTE: 10,  // Heavy processing
  CLIP_GENERATION_PER_MINUTE: 3, // Light processing
  STATUS_CHECK: 0.1,
  WEBHOOK_DELIVERY: 1
};

export async function POST(request: NextRequest) {
  try {
    // Authenticate the request (Support both API Key and Session)
    let clientData = null;
    let apiKeyData = null;
    let userId = null;

    // 1. Try API Key Auth first
    const authResult = await authenticateApiKey(request);

    if (authResult.success) {
      clientData = authResult.client;
      apiKeyData = authResult.apiKey;
      userId = clientData.userId;
    } else {
      // 2. Fallback to Session Auth (for Dashboard users)
      const session = await auth(); // Using the imported auth helper
      if (session?.user?.id) {
        userId = session.user.id;
        // For session users, we might not have a "client" object with creditBalance in the same way
        // We'll rely on the subscription/plan limits logic below
      } else {
        // If both fail, return the original API key error
        return NextResponse.json(
          { error: authResult.error || 'Unauthorized: Invalid API Key or Session' },
          { status: 401 }
        );
      }
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const numClips = parseInt(formData.get('num_clips') as string) || 3;
    const aspectRatio = formData.get('aspect_ratio') as string || '9:16';
    const noiseReduction = formData.get('noise_reduction') === 'true';
    const nrMethod = formData.get('nr_method') as string;
    const webhookUrl = formData.get('webhook_url') as string;

    const clientDuration = formData.get('duration') ? parseFloat(formData.get('duration') as string) : null;
    const clientResolution = formData.get('resolution') as string;

    // Validate required fields
    if (!file) {
      return NextResponse.json(
        { error: 'Missing required field: file' },
        { status: 400 }
      );
    }

    // Validate file type
    if (!file.type.startsWith('video/')) {
      return NextResponse.json(
        { error: 'Invalid file type. Only video files are allowed.' },
        { status: 400 }
      );
    }

    // Get user limits (works for both API client user and Session user)
    const userWithLimits = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscription: {
          include: {
            subscriptionPlan: true
          }
        }
      }
    });

    if (!userWithLimits) {
      return NextResponse.json(
        { error: 'User not found. Please re-authenticate.' },
        { status: 401 }
      );
    }

    // Default limits (fallback to Free tier logic if everything fails)
    // 100MB size, 5 mins duration, 2 concurrent
    let maxFileSize = 100 * 1024 * 1024;
    let minutesAllowed = 5;
    let maxConcurrent = 2;

    if (userWithLimits?.subscription?.subscriptionPlan) {
      const plan = userWithLimits.subscription.subscriptionPlan;
      // Convert MB to Bytes for comparison
      maxFileSize = plan.maxFileSize * 1024 * 1024;
      minutesAllowed = plan.minutesAllowed;
      maxConcurrent = plan.maxConcurrentRequests + (userWithLimits.maxConcurrentRequests || 0);
    }

    // Validate file size against PLAN LIMIT
    if (file.size > maxFileSize) {
      return NextResponse.json(
        {
          error: 'File size limit exceeded',
          details: `Your plan allows details files up to ${Math.round(maxFileSize / (1024 * 1024))}MB. This file is ${Math.round(file.size / (1024 * 1024))}MB.`
        },
        { status: 400 }
      );
    }

    // Estimate video duration (rough estimate based on file size if no client duration)
    const estimatedDurationSeconds = clientDuration || Math.max(60, file.size / (1024 * 1024));
    const estimatedMinutes = Math.ceil(estimatedDurationSeconds / 60);

    // Validate duration against PLAN LIMIT
    if (estimatedMinutes > minutesAllowed) {
      return NextResponse.json(
        {
          error: 'Video duration limit exceeded',
          details: `Your plan allows videos up to ${minutesAllowed} minutes. This video is ${estimatedMinutes} minutes.`
        },
        { status: 400 }
      );
    }

    // Calculate required credits
    const uploadCredits = estimatedMinutes * API_CREDIT_COSTS.VIDEO_UPLOAD_PER_MINUTE;
    const clipsCredits = numClips * estimatedMinutes * API_CREDIT_COSTS.CLIP_GENERATION_PER_MINUTE;
    const totalCreditsRequired = uploadCredits + clipsCredits;

    // Check credit balance (Only if using API Key Client logic)
    if (clientData && clientData.creditBalance < totalCreditsRequired) {
      return NextResponse.json({
        error: 'Insufficient credits',
        details: {
          required: totalCreditsRequired,
          available: clientData.creditBalance,
          breakdown: {
            upload: uploadCredits,
            clipGeneration: clipsCredits
          }
        }
      }, { status: 402 }); // Payment Required
    }
    // If using Session, we might check user credits here (if user.credits exists)
    // For now, we assume subscription limits are potentially enough or implement user credit check if needed.

    // Check concurrent processing limits
    const activeJobsCount = await prisma.video.count({
      where: {
        userId: userId,
        status: {
          in: ['UPLOADING', 'PROCESSING']
        }
      }
    });

    if (activeJobsCount >= maxConcurrent) {
      return NextResponse.json({
        error: 'Concurrent processing limit reached',
        details: {
          activeJobs: activeJobsCount,
          limit: maxConcurrent,
          message: `You have ${activeJobsCount} active jobs. Your plan allows ${maxConcurrent} concurrent jobs. Please wait for a job to finish.`
        }
      }, { status: 429 }); // Too Many Requests
    }

    console.log('Creating processing job for:', {
      userId,
      authSource: clientData ? 'API_KEY' : 'SESSION',
      originalFileName: file.name
    });

    // Create processing job in database
    const processingJob = await prisma.$transaction(async (tx) => {
      // Create video record
      const video = await tx.video.create({
        data: {
          userId: userId,
          title: file.name,
          description: `API upload - ${numClips} clips requested. ${clientResolution ? `Resolution: ${clientResolution}` : ''}`,
          originalUrl: '', // Will be set after upload
          uploadPath: '', // Will be set after upload
          duration: Math.round(estimatedDurationSeconds),
          fileSize: file.size,
          status: 'UPLOADING',
          aspectRatio: clientResolution ? `${aspectRatio}|${clientResolution}` : aspectRatio,
          numClipsRequested: numClips,
          creditsDeducted: totalCreditsRequired
        }
      });

      // Consume credits ONLY if clientData exists (API Key flow)
      if (clientData) {
        const creditResult = await consumeCredits(
          clientData.id,
          totalCreditsRequired,
          `Video processing: ${file.name} (${numClips} clips)`,
          {
            endpoint: '/api/v1/videos/process',
            videoId: video.id
          }
        );

        if (!creditResult.success) {
          throw new Error(creditResult.error || 'Failed to consume credits');
        }

        // Log API usage
        await tx.apiUsage.create({
          data: {
            clientId: clientData.id,
            apiKeyId: apiKeyData.id,
            endpoint: '/api/v1/videos/process',
            method: 'POST',
            creditsConsumed: totalCreditsRequired,
            requestPayloadSize: file.size,
            statusCode: 202, // Accepted
            videoId: video.id,
            ipAddress: request.headers.get('x-forwarded-for') ||
              request.headers.get('x-real-ip') ||
              'unknown',
            userAgent: request.headers.get('user-agent') || 'unknown'
          }
        });
      }

      return video;
    });

    // Forward to external API
    const externalApiBaseUrl = process.env.EXTERNAL_API_BASE_URL || 'https://api.editur.ai';
    const externalApiUrl = `${externalApiBaseUrl}/api/v1/videos/process`;

    console.log(`🚀 Forwarding to external API: ${externalApiUrl}`);

    // Create a new FormData instance to forward
    const forwardFormData = new FormData();
    forwardFormData.append('file', file);
    forwardFormData.append('num_clips', numClips.toString());
    forwardFormData.append('aspect_ratio', aspectRatio);

    if (noiseReduction) {
      forwardFormData.append('noise_reduction', 'true');
      forwardFormData.append('nr_method', nrMethod || 'afftdn');
    }

    if (webhookUrl) {
      forwardFormData.append('webhook_url', webhookUrl);
    }

    // Include authentication for the external API
    // Include authentication for the external API
    const externalApiKey = process.env.EXTERNAL_API_KEY;
    const headers: HeadersInit = {};
    if (externalApiKey) {
      headers['Authorization'] = `Bearer ${externalApiKey}`;
    }

    let externalJobId: string;

    try {
      const externalResponse = await fetch(externalApiUrl, {
        method: 'POST',
        body: forwardFormData,
        headers: headers,
        signal: AbortSignal.timeout(30000) // Extended timeout to 30s
      });

      if (!externalResponse.ok) {
        throw new Error(`External API status: ${externalResponse.status}`);
      }

      const externalData = await externalResponse.json();
      console.log("✅ External API response:", externalData);

      externalJobId = externalData.data?.processingId || externalData.data?.externalJobId || `job_${Date.now()}_fallback`;

    } catch (externalError: any) {
      console.error(`❌ External API Failed: ${externalError.message}`);

      // FALLBACK: Save locally if external API fails (Localhost Dev Mode)
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const timestamp = Date.now();
        const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
        const fileName = `${timestamp}-${cleanName}`;
        const uploadDir = path.join(process.cwd(), 'public', 'uploads');
        const filePath = path.join(uploadDir, fileName);

        await writeFile(filePath, buffer);
        const localUrl = `/uploads/${fileName}`;

        await prisma.video.update({
          where: { id: processingJob.id },
          data: {
            status: 'UPLOADED',
            originalUrl: localUrl,
            uploadPath: filePath
          }
        });
      } catch (localError) {
        console.error("❌ Local Fallback Failed:", localError);
        // If local save also fails, we mark uploaded but it won't play
        await prisma.video.update({
          where: { id: processingJob.id },
          data: { status: 'UPLOADED' }
        });
      }

      // Return success warning
      return NextResponse.json({
        success: true,
        message: 'Video uploaded locally. Processing service is currently unavailable.',
        warning: 'Processing service unavailable',
        data: {
          processingId: processingJob.id,
          externalJobId: null,
          status: 'UPLOADED',
          originalUrl: `/uploads/${file.name}`,
          estimatedDuration: estimatedDurationSeconds,
          creditsConsumed: totalCreditsRequired,
          remainingCredits: clientData ? (clientData.creditBalance - totalCreditsRequired) : 0,
        }
      }, { status: 202 });
    }

    // Update video with external job ID
    await prisma.video.update({
      where: { id: processingJob.id },
      data: {
        externalJobId,
        status: 'PROCESSING'
      }
    });

    // Return processing job details
    return NextResponse.json({
      success: true,
      message: 'Video processing started',
      data: {
        processingId: processingJob.id,
        externalJobId,
        status: 'PROCESSING',
        estimatedDuration: estimatedDurationSeconds,
        creditsConsumed: totalCreditsRequired,
        remainingCredits: clientData ? (clientData.creditBalance - totalCreditsRequired) : 0, // Session users utilize subscription limits, not credits balance
        webhook: webhookUrl ? {
          url: webhookUrl,
          events: ['processing.completed', 'processing.failed']
        } : null,
        statusEndpoint: `/api/v1/videos/${processingJob.id}/status`,
        // Estimated time: video duration ± 25% (average 1.25x duration)
        estimatedCompletionTime: new Date(Date.now() + estimatedDurationSeconds * 1.25 * 1000)
      }
    }, { status: 202 }); // Accepted

  } catch (error) {
    console.error('Video processing error:', error);

    // If it's a credit-related error, return payment required
    if (error instanceof Error && error.message.includes('credit')) {
      return NextResponse.json(
        { error: error.message },
        { status: 402 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}