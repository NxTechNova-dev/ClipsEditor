import { NextRequest, NextResponse } from 'next/server';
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
    // Authenticate the request
    const authResult = await authenticateApiKey(request);
    if (!authResult.success) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { client, apiKey } = authResult;

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const numClips = parseInt(formData.get('num_clips') as string) || 3;
    const aspectRatio = formData.get('aspect_ratio') as string || '9:16';
    const webhookUrl = formData.get('webhook_url') as string;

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

    // Get user's plan limits
    const userWithLimits = await prisma.user.findUnique({
      where: { id: client.userId },
      include: {
        subscription: {
          include: {
            subscriptionPlan: true
          }
        }
      }
    });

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

    // Estimate video duration (rough estimate based on file size)
    // This is a rough estimate - in production, you'd want to get actual duration
    const estimatedDurationSeconds = Math.max(60, file.size / (1024 * 1024)); // Rough estimate
    const estimatedMinutes = Math.ceil(estimatedDurationSeconds / 60);

    // Validate duration against PLAN LIMIT
    if (estimatedMinutes > minutesAllowed) {
      return NextResponse.json(
        {
          error: 'Video duration limit exceeded',
          details: `Your plan allows videos up to ${minutesAllowed} minutes. This video is estimated to be ${estimatedMinutes} minutes.`
        },
        { status: 400 }
      );
    }

    // Calculate required credits
    const uploadCredits = estimatedMinutes * API_CREDIT_COSTS.VIDEO_UPLOAD_PER_MINUTE;
    const clipsCredits = numClips * estimatedMinutes * API_CREDIT_COSTS.CLIP_GENERATION_PER_MINUTE;
    const totalCreditsRequired = uploadCredits + clipsCredits;

    // Check credit balance
    if (client.creditBalance < totalCreditsRequired) {
      return NextResponse.json({
        error: 'Insufficient credits',
        details: {
          required: totalCreditsRequired,
          available: client.creditBalance,
          breakdown: {
            upload: uploadCredits,
            clipGeneration: clipsCredits
          }
        }
      }, { status: 402 }); // Payment Required
    }

    // Check concurrent processing limits
    const activeJobsCount = await prisma.video.count({
      where: {
        userId: client.userId,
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

    // Create processing job in database
    const processingJob = await prisma.$transaction(async (tx) => {
      // Create video record
      const video = await tx.video.create({
        data: {
          userId: client.userId,
          title: file.name,
          description: `API upload - ${numClips} clips requested`,
          originalUrl: '', // Will be set after upload
          uploadPath: '', // Will be set after upload
          duration: Math.round(estimatedDurationSeconds),
          fileSize: file.size,
          status: 'UPLOADING',
          aspectRatio,
          numClipsRequested: numClips,
          creditsDeducted: totalCreditsRequired
        }
      });

      // Consume credits upfront
      const creditResult = await consumeCredits(
        client.id,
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
          clientId: client.id,
          apiKeyId: apiKey.id,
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

      return video;
    });

    // Here you would integrate with the external API (api.editur.ai)
    // For now, we'll simulate the processing
    const externalJobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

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
        remainingCredits: client.creditBalance - totalCreditsRequired,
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
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}