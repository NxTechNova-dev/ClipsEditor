import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/v1/videos/{id}/debug
 * 
 * Returns complete debug information about a video processing job including:
 * - Video metadata
 * - All pipeline artifacts (audio, transcript, clips plan)
 * - Generated clips
 * - Processing timeline
 */
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await auth();
        if (!session || !session.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id: videoId } = await params;

        const video = await prisma.video.findUnique({
            where: { id: videoId },
            include: {
                clips: {
                    orderBy: { startTime: 'asc' }
                }
            }
        });

        if (!video) {
            return NextResponse.json({ error: "Video not found" }, { status: 404 });
        }

        // Check ownership (unless admin)
        if (video.userId !== session.user.id && session.user.role !== 'ADMIN') {
            return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
        }

        // Format response with all debug information
        const response = {
            success: true,
            video: {
                id: video.id,
                title: video.title,
                status: video.status,
                error: video.error,
                createdAt: video.uploadedAt,
                processedAt: video.processedAt,
                duration: video.duration,
                fileSize: video.fileSize,
                aspectRatio: video.aspectRatio,
                numClipsRequested: video.numClipsRequested
            },
            pipeline: {
                step1_upload: {
                    name: "Video Upload",
                    status: video.originalUrl ? "completed" : "pending",
                    data: {
                        originalUrl: video.originalUrl,
                        uploadPath: video.uploadPath
                    }
                },
                step2_audio: {
                    name: "Audio Extraction",
                    status: video.audioUrl ? "completed" : "pending",
                    data: {
                        audioUrl: video.audioUrl
                    },
                    actions: video.audioUrl ? [
                        { label: "Play/Download Audio", url: video.audioUrl }
                    ] : []
                },
                step3_transcription: {
                    name: "Transcription",
                    status: video.wordTimestampUrl ? "completed" : (video.externalJobId ? "processing" : "pending"),
                    data: {
                        externalJobId: video.externalJobId,
                        wordTimestampUrl: video.wordTimestampUrl,
                        hasWordTimestamps: video.hasWordTimestamps
                    },
                    actions: video.wordTimestampUrl ? [
                        { label: "View/Download Transcript JSON", url: video.wordTimestampUrl }
                    ] : []
                },
                step4_clip_selection: {
                    name: "AI Clip Selection",
                    status: video.clipsPlanUrl ? "completed" : "pending",
                    data: {
                        clipsPlanUrl: video.clipsPlanUrl
                    },
                    actions: video.clipsPlanUrl ? [
                        { label: "View/Download Clips Plan JSON", url: video.clipsPlanUrl }
                    ] : []
                },
                step5_video_cutting: {
                    name: "Video Processing (FFmpeg)",
                    status: video.clips.length > 0 ? "completed" : "pending",
                    data: {
                        clipsGenerated: video.clips.length
                    }
                }
            },
            clips: video.clips.map((clip, index) => ({
                index: index + 1,
                id: clip.id,
                title: clip.title,
                filename: clip.filename,
                startTime: clip.startTime,
                endTime: clip.endTime,
                duration: clip.duration,
                reason: clip.reason,
                urls: {
                    main: clip.url,
                    trimmed: clip.trimmedUrl,
                    subtitle: clip.subtitleUrl
                },
                meta: {
                    hasSubtitle: clip.hasSrt,
                    hasWordTimestamps: clip.hasWordTimestamps
                }
            })),
            stats: {
                totalClips: video.clips.length,
                totalDuration: video.clips.reduce((sum, c) => sum + (c.duration || 0), 0),
                creditsUsed: video.creditsDeducted
            }
        };

        return NextResponse.json(response);

    } catch (error: any) {
        console.error("Error in debug endpoint:", error);
        return NextResponse.json(
            { error: "Internal server error", details: error.message },
            { status: 500 }
        );
    }
}
