import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const FAL_KEY = process.env.FAL_KEY;
const FAL_QUEUE_URL = "https://queue.fal.run/fal-ai/topaz/upscale/video";

export async function POST(request: NextRequest) {
    try {
        if (!FAL_KEY) {
            return NextResponse.json({ error: "Fal.ai key not configured" }, { status: 500 });
        }

        const session = await auth();
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { clipId } = await request.json();

        const clip = await prisma.clip.findUnique({
            where: { id: clipId },
            include: { video: true }
        });

        if (!clip) {
            return NextResponse.json({ error: "Clip not found" }, { status: 404 });
        }

        // Call Fal.ai to queue the job
        const falResponse = await fetch(FAL_QUEUE_URL, {
            method: "POST",
            headers: {
                "Authorization": `Key ${FAL_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                video_url: clip.url
            })
        });

        if (!falResponse.ok) {
            const errorText = await falResponse.text();
            throw new Error(`Fal.ai error: ${errorText}`);
        }

        const falData = await falResponse.json();
        const requestId = falData.request_id;

        return NextResponse.json({ requestId, message: "Upscaling started" });

    } catch (error: any) {
        console.error("Upscale start error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function GET(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const requestId = searchParams.get('requestId');

        if (!requestId) {
            return NextResponse.json({ error: "Missing requestId" }, { status: 400 });
        }

        if (!FAL_KEY) {
            return NextResponse.json({ error: "Configuration error" }, { status: 500 });
        }

        // Check status with Fal
        // Note: using the /requests/<id> endpoint to get full details including result
        const statusUrl = `${FAL_QUEUE_URL}/requests/${requestId}`;

        const falStatusRes = await fetch(statusUrl, {
            method: 'GET',
            headers: {
                "Authorization": `Key ${FAL_KEY}`,
                "Content-Type": "application/json"
            }
        });

        if (!falStatusRes.ok) {
            throw new Error("Failed to check status with Fal.ai");
        }

        const data = await falStatusRes.json();
        const status = data.status; // "IN_QUEUE", "IN_PROGRESS", "COMPLETED", "FAILED"

        if (status === 'COMPLETED') {
            // Check if we already created the clip
            // The requestId acts as a unique processingId
            const existingClip = await prisma.clip.findFirst({
                where: { processingId: requestId }
            });

            if (existingClip) {
                return NextResponse.json({ status: 'COMPLETED', clip: existingClip });
            }

            // Find the original clip to link (we don't pass it in poll, but we need it)
            // Issue: We don't have the original clip ID here. 
            // Solution: We should rely on the client or store it?
            // Actually, we can't create the new clip properly without the VIDEO ID.
            // We can iterate: the user logic in ClipsList calls this repeatedly.
            // BUT, to create the new clip, we need the `videoId`.
            // We can store `videoId` in a temporary `processing_map` or pass it in the GET params.
            // Let's pass `originalClipId` in GET params from client.

            const originalClipId = searchParams.get('originalClipId');
            if (!originalClipId) {
                // If we forgot to pass it, we can't create the record easily unless we search by URL match?
                // Instead of complicating, let's update the CLIENT to pass originalClipId in the poll request.
                // Or, better: return the result URL and let the CLIENT send a "Save" request.
                // BUT, we want to keep logic on server.
                // So I will update Step 1 (POST) to simply return requestId.
                // And Update ClipsList to pass `clipId` in global state?
                // Let's modify the GET logic to Require `originalClipId`.
                /* 
                  Actually, the Fal response doesn't give us context back.
                  So I will ask the Frontend to provide `originalClipId` in the poll request.
                */
                // I'll update the Frontend code in a moment.
                // For now, I'll return the raw result and status.

                if (data.response_url || data.json_output) {
                    // If we have result, return it.
                    // Note: fal might return `result` or `json_output` or simply the body is the result?
                    // For /requests/<id>, usually the body contains logs and `result`.
                    /* Example:
                       { status: "COMPLETED", response_url: "...", result: { video: { url: ... } } }
                    */
                    const videoUrl = data.result?.video?.url || data.response_url;
                    return NextResponse.json({ status: 'COMPLETED', videoUrl });
                }
            }

            // If we have the originalClipId, we create the clip here.
            if (originalClipId) {
                const originalClip = await prisma.clip.findUnique({
                    where: { id: originalClipId }
                });

                if (originalClip && (data.result?.video?.url || data.response_url)) {
                    const newUrl = data.result?.video?.url || data.response_url;

                    const newClip = await prisma.clip.create({
                        data: {
                            videoId: originalClip.videoId,
                            title: `Upscaled: ${originalClip.title}`,
                            url: newUrl,
                            startTime: originalClip.startTime,
                            endTime: originalClip.endTime,
                            duration: originalClip.duration,
                            filename: `upscaled_${originalClip.filename}`,
                            processingId: requestId,
                            // status: 'READY' - Clip model does not have status field
                        }
                    });
                    return NextResponse.json({ status: 'COMPLETED', clip: newClip });
                }
            }
        }

        return NextResponse.json({ status });

    } catch (error: any) {
        console.error("Upscale status error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
