
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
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

        // Use Orchestrator
        const result = await checkVideoStatus(videoId);

        if (result.error) {
            // If video not found or other non-fatal error that implies 404
            if (result.status === 'NOT_FOUND') {
                return NextResponse.json({ error: result.error }, { status: 404 });
            }
        }

        // If returned ANALYZING with transcript, it means we just finished transcription.
        // Trigger the next phase (Fire & Forget)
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
