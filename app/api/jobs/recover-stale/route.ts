import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { checkVideoStatus, advancePipeline } from '@/lib/pipelines/orchestrator';

// Stale job timeout in minutes
const STALE_JOB_TIMEOUT_MINUTES = 15;
const MAX_RETRIES = 3;

/**
 * POST /api/jobs/recover-stale
 * 
 * Finds and recovers stale video processing jobs.
 * A job is considered stale if:
 * - Status is ANALYZING 
 * - processingStartedAt is more than STALE_JOB_TIMEOUT_MINUTES ago
 * - processingRetries < MAX_RETRIES
 */
export async function POST(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const userId = session.user.id;
        const { videoId } = await req.json().catch(() => ({}));

        // Calculate stale threshold
        const staleThreshold = new Date();
        staleThreshold.setMinutes(staleThreshold.getMinutes() - STALE_JOB_TIMEOUT_MINUTES);

        // Build query - either specific video or all stale jobs for this user
        const where: any = {
            userId,
            status: 'ANALYZING',
            processingStartedAt: {
                lt: staleThreshold
            },
            processingRetries: {
                lt: MAX_RETRIES
            }
        };

        if (videoId) {
            where.id = videoId;
        }

        // Find stale jobs
        const staleVideos = await prisma.video.findMany({
            where,
            select: {
                id: true,
                title: true,
                status: true,
                processingStartedAt: true,
                processingRetries: true,
                wordTimestampUrl: true
            }
        });

        console.log(`[Stale Job Recovery] Found ${staleVideos.length} stale jobs for user ${userId}`);

        const recovered: string[] = [];
        const failed: string[] = [];

        for (const video of staleVideos) {
            try {
                console.log(`[Stale Job Recovery] Processing stale job: ${video.id} (${video.title})`);

                // Increment retry counter
                await prisma.video.update({
                    where: { id: video.id },
                    data: {
                        processingRetries: (video.processingRetries || 0) + 1,
                        processingStartedAt: null, // Will be set again when restarted
                        processingHeartbeat: null
                    } as any
                });

                // Check if we have transcript data to continue from
                if (video.wordTimestampUrl) {
                    // Fetch transcript and restart from where we left off
                    const transcriptResponse = await fetch(video.wordTimestampUrl);
                    if (transcriptResponse.ok) {
                        const transcriptData = await transcriptResponse.json();

                        console.log(`[Stale Job Recovery] Restarting pipeline for ${video.id} with existing transcript`);

                        // Fire and forget - restart the pipeline
                        (async () => {
                            try {
                                await advancePipeline(video.id, transcriptData);
                            } catch (e) {
                                console.error(`[Stale Job Recovery] Failed to restart ${video.id}:`, e);
                            }
                        })();

                        recovered.push(video.id);
                    } else {
                        throw new Error('Could not fetch transcript');
                    }
                } else {
                    // No transcript - need to restart from transcription
                    // Mark as PENDING to restart full pipeline
                    await prisma.video.update({
                        where: { id: video.id },
                        data: {
                            status: 'PENDING',
                            error: 'Restarted after stale job detection (no transcript found)'
                        }
                    });
                    recovered.push(video.id);
                }
            } catch (error: any) {
                console.error(`[Stale Job Recovery] Failed to recover ${video.id}:`, error);

                // Mark as failed if max retries exceeded
                if ((video.processingRetries || 0) >= MAX_RETRIES - 1) {
                    await prisma.video.update({
                        where: { id: video.id },
                        data: {
                            status: 'FAILED',
                            error: `Processing failed after ${MAX_RETRIES} attempts: ${error.message}`,
                            processingStartedAt: null,
                            processingHeartbeat: null
                        } as any
                    });
                }
                failed.push(video.id);
            }
        }

        return NextResponse.json({
            success: true,
            message: `Processed ${staleVideos.length} stale jobs`,
            recovered: recovered.length,
            failed: failed.length,
            details: { recovered, failed }
        });

    } catch (error: any) {
        console.error('[Stale Job Recovery] Error:', error);
        return NextResponse.json(
            { error: error.message || 'Recovery failed' },
            { status: 500 }
        );
    }
}

/**
 * GET /api/jobs/recover-stale
 * 
 * Check for stale jobs without recovering them (dry run)
 */
export async function GET(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const userId = session.user.id;

        // Calculate stale threshold
        const staleThreshold = new Date();
        staleThreshold.setMinutes(staleThreshold.getMinutes() - STALE_JOB_TIMEOUT_MINUTES);

        // Find stale jobs
        const staleVideos = await prisma.video.findMany({
            where: {
                userId,
                status: 'ANALYZING',
                processingStartedAt: {
                    lt: staleThreshold
                },
                processingRetries: {
                    lt: MAX_RETRIES
                }
            },
            select: {
                id: true,
                title: true,
                status: true,
                processingStartedAt: true,
                processingRetries: true
            }
        });

        return NextResponse.json({
            success: true,
            staleJobs: staleVideos.length,
            jobs: staleVideos.map(v => ({
                id: v.id,
                title: v.title,
                staleFor: Math.round((Date.now() - (v.processingStartedAt?.getTime() || Date.now())) / 1000 / 60) + ' minutes',
                retries: v.processingRetries
            }))
        });

    } catch (error: any) {
        console.error('[Stale Job Check] Error:', error);
        return NextResponse.json(
            { error: error.message || 'Check failed' },
            { status: 500 }
        );
    }
}
