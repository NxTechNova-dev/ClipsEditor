import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const userId = session.user.id;

        // Fetch user's uploaded videos
        const videos = await prisma.video.findMany({
            where: {
                userId,
                status: { not: 'DELETED' } // Assuming a status or soft delete
            },
            orderBy: { createdAt: 'desc' },
            take: 20,
            select: {
                id: true,
                title: true,
                originalUrl: true,
                thumbnailUrl: true,
                duration: true,
                createdAt: true,
                status: true
            }
        });

        // Fetch user's generated clips (if you have a Clip model)
        // For now, we'll just return videos, but structure it for both
        // const clips = await prisma.clip.findMany(...)

        return NextResponse.json({
            assets: [
                ...videos.map(v => ({
                    id: v.id,
                    type: 'video',
                    url: v.originalUrl,
                    thumbnail: v.thumbnailUrl || null, // Generate or use placeholder on frontend
                    title: v.title || "Untitled Video",
                    duration: v.duration,
                    createdAt: v.createdAt
                }))
            ]
        });

    } catch (error) {
        console.error("Error fetching assets:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
