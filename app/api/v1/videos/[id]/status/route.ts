
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { checkVideoStatus, advancePipeline } from "@/lib/pipelines/orchestrator";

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

        // Get the video directly for progress info
        const video = await prisma.video.findUnique({
            where: { id: videoId }
        });

        if (!video) {
            return NextResponse.json({ error: "Video not found" }, { status: 404 });
        }

        // For Video Ad generation, return the video object directly
        // This allows the frontend to read progress from description field
        if (video.status === 'PROCESSING' || video.status === 'COMPLETED' || video.status === 'FAILED') {
            return NextResponse.json({
                success: true,
                video: {
                    id: video.id,
                    status: video.status,
                    originalUrl: video.originalUrl,
                    description: video.description,
                    error: video.error
                }
            });
        }

        // For other video types, use the orchestrator
        const result = await checkVideoStatus(videoId);

        if (result.error) {
            if (result.status === 'NOT_FOUND') {
                return NextResponse.json({ error: result.error }, { status: 404 });
            }
        }

        // If returned ANALYZING with transcript, trigger the next phase
        if (result.status === 'ANALYZING' && result.transcript) {
            console.log(`[Status Route] Triggering background advancement for ${videoId}`);
            (async () => {
                try {
                    await advancePipeline(videoId, result.transcript);
                } catch (e) {
                    console.error("[Status Route] Background advancement failed", e);
                }
            })();
        }

        return NextResponse.json({
            success: true,
            video: {
                id: videoId,
                status: result.status,
                originalUrl: result.originalUrl,
                error: result.error
            },
            data: {
                status: result.status,
                processingId: videoId,
                message: result.message,
                clips: result.clips,
                error: result.error
            }
        });

    } catch (error: any) {
        console.error("Error in status check:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
