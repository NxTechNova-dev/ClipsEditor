import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// GET request handler
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Get the user session
    const session = await auth();

    // Check if user is authenticated
    if (!session || !session.user) {
      return NextResponse.json(
        { message: "Unauthorized access" },
        { status: 401 }
      );
    }

    const { id } = await params;

    // Fetch the video
    const video = await prisma.video.findUnique({
      where: { id: id },
    });

    if (!video) {
      return NextResponse.json(
        { message: "Video not found" },
        { status: 404 }
      );
    }

    // Check if user owns the video or is an admin
    if (video.userId !== session.user.id && session.user.role !== "ADMIN") {
      return NextResponse.json(
        { message: "You don't have permission to view this video" },
        { status: 403 }
      );
    }

    // If video has a clipId, fetch the clip to get start time for caption syncing
    let clipStartTime = 0;
    let hook: string | null = null;
    let highlights: string | null = null;
    let clipTitle: string | null = null;

    if (video.clipId) {
      const clip = await prisma.clip.findUnique({
        where: { id: video.clipId },
        select: {
          startTime: true,
          hook: true,
          highlights: true,
          title: true
        }
      });
      if (clip) {
        clipStartTime = clip.startTime;
        hook = clip.hook;
        highlights = clip.highlights;
        clipTitle = clip.title;
      }
    }

    // Debug Log
    console.log(`[API] Video Detail ${id}:`);
    console.log(` - withCaptions: ${video.withCaptions}`);
    console.log(` - wordTimestampUrl: ${video.wordTimestampUrl}`);
    console.log(` - status: ${video.status}`);
    console.log(` - clipId: ${video.clipId} (Start: ${clipStartTime})`);

    return NextResponse.json({
      ...video,
      clipStartTime,
      // Add romanization metadata (CRITICAL for Editor to load correct transcript)
      scriptType: (video as any).scriptType || 'native',
      romanizedText: (video as any).romanizedText || null,
      language: (video as any).language || null,
      textDirection: (video as any).textDirection || 'ltr',
      metadata: {
        title: clipTitle || video.title || 'Untitled',
        hook: hook || '',
        highlights: highlights || ''
      }
    }, { status: 200 });
  } catch (error) {
    console.error("Error fetching video:", error);
    return NextResponse.json(
      { message: "An error occurred while fetching the video" },
      { status: 500 }
    );
  }
}

// DELETE request handler
// DELETE request handler
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Get the user session
    const session = await auth();

    // Check if user is authenticated
    if (!session || !session.user) {
      return NextResponse.json(
        { message: "Unauthorized access" },
        { status: 401 }
      );
    }

    const { id } = await params;

    // Fetch the video to check ownership
    const video = await prisma.video.findUnique({
      where: { id: id },
    });

    if (!video) {
      return NextResponse.json(
        { message: "Video not found" },
        { status: 404 }
      );
    }

    // Check if user owns the video or is an admin
    if (video.userId !== session.user.id && session.user.role !== "ADMIN") {
      return NextResponse.json(
        { message: "You don't have permission to delete this video" },
        { status: 403 }
      );
    }

    // Delete the video
    await prisma.video.delete({
      where: { id: id },
    });

    return NextResponse.json(
      { message: "Video deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error deleting video:", error);
    return NextResponse.json(
      { message: "An error occurred while deleting the video" },
      { status: 500 }
    );
  }
} 