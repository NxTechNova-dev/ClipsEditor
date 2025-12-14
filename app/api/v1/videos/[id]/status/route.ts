import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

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
            where: { id: videoId, userId: session.user.id }
        });

        if (!video) {
            return NextResponse.json({ error: "Video not found" }, { status: 404 });
        }

        // If already completed or failed, return local status
        if (['COMPLETED', 'FAILED'].includes(video.status)) {
            return NextResponse.json({
                success: true,
                data: {
                    status: video.status,
                    processingId: video.id
                }
            });
        }

        // If no external ID, we can't check (maybe it failed to start?)
        if (!video.externalJobId) {
            return NextResponse.json({
                success: true,
                data: {
                    status: video.status, // Likely 'UPLOADING' or 'PROCESSING' from initial creation
                    message: "Waiting for external job ID..."
                }
            });
        }

        // Check external API
        const externalApiBaseUrl = process.env.EXTERNAL_API_BASE_URL || 'https://api.editur.ai';
        const externalUrl = `${externalApiBaseUrl}/api/v1/videos/${video.externalJobId}/status`;

        const response = await fetch(externalUrl, {
            headers: {
                // 'Authorization': `Bearer ${process.env.EXTERNAL_API_KEY}`
            }
        });

        if (!response.ok) {
            console.error(`Status check failed: ${response.status} for ${externalUrl}`);
            // Return current local status but maybe log error?
            return NextResponse.json({
                success: true,
                data: {
                    status: video.status,
                    message: "External check failed"
                }
            });
        }

        const data = await response.json();
        const externalStatus = data.data?.status?.toUpperCase(); // e.g. 'COMPLETED'

        if (externalStatus && externalStatus !== video.status) {
            // Sync status
            await prisma.video.update({
                where: { id: videoId },
                data: { status: externalStatus }
            });

            // If completed, sync clips
            if (externalStatus === 'COMPLETED' && data.data?.clips && Array.isArray(data.data.clips)) {
                // Check if clips already exist to avoid duplicates
                const existingClipsCount = await prisma.clip.count({ where: { videoId } });

                if (existingClipsCount === 0) {
                    console.log(`Syncing ${data.data.clips.length} clips for video ${videoId}`);

                    for (const clipData of data.data.clips) {
                        await prisma.clip.create({
                            data: {
                                videoId: videoId,
                                title: clipData.title || `Clip ${clipData.id || ''}`,
                                url: clipData.url,
                                startTime: clipData.startTime || 0,
                                endTime: clipData.endTime || 0,
                                duration: clipData.duration || 0,
                                filename: clipData.filename || '',
                                processingId: video.externalJobId
                            }
                        });
                    }
                }
            }
        }

        return NextResponse.json({
            success: true,
            data: {
                status: externalStatus || video.status,
                processingId: video.id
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
