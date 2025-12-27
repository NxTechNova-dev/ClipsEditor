import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// GET clip by ID - returns clip details including caption URLs
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: clipId } = await params;

    const clip = await prisma.clip.findUnique({
      where: { id: clipId },
      include: { video: true }
    });

    if (!clip) {
      return NextResponse.json({ error: "Clip not found" }, { status: 404 });
    }

    // Verify ownership
    if (clip.video.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    console.log(`[API] GET clip/${clipId}:`, {
      wordTimestampUrl: clip.wordTimestampUrl,
      subtitleUrl: clip.subtitleUrl,
      withCaptions: clip.withCaptions
    });

    return NextResponse.json({
      id: clip.id,
      title: clip.title,
      url: clip.url,
      startTime: clip.startTime,
      endTime: clip.endTime,
      duration: clip.duration,
      wordTimestampUrl: clip.wordTimestampUrl,
      subtitleUrl: clip.subtitleUrl,
      withCaptions: clip.withCaptions,
      hasWordTimestamps: clip.hasWordTimestamps,
      hook: clip.hook,
      highlights: clip.highlights,
      // Romanization metadata - prioritize clip's own fields (copied from parent during creation)
      scriptType: (clip as any).scriptType || 'native',
      romanizedText: (clip as any).romanizedText || null,  // Clip's own romanized URL
      language: (clip as any).language || null,
      textDirection: (clip as any).textDirection || 'ltr',
      // Parent video info as fallback
      video: {
        id: clip.video.id,
        title: clip.video.title,
        wordTimestampUrl: clip.video.wordTimestampUrl,
        romanizedText: (clip.video as any).romanizedText,
        scriptType: (clip.video as any).scriptType
      }
    });

  } catch (error: any) {
    console.error("[API] Error fetching clip:", error);
    return NextResponse.json(
      { error: "Failed to fetch clip" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: clipId } = await params;

    // Find the clip and verify ownership
    const clip = await prisma.clip.findUnique({
      where: { id: clipId },
      include: { video: true }
    });

    if (!clip) {
      return NextResponse.json({ error: "Clip not found" }, { status: 404 });
    }

    if (clip.video.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Delete the clip (renditions will be cascade deleted)
    await prisma.clip.delete({
      where: { id: clipId }
    });

    console.log(`[API] Deleted clip: ${clipId} by user: ${session.user.id}`);

    return NextResponse.json({
      success: true,
      message: "Clip deleted successfully"
    });

  } catch (error: any) {
    console.error("[API] Error deleting clip:", error);
    return NextResponse.json(
      { error: "Failed to delete clip" },
      { status: 500 }
    );
  }
}

// PATCH - update clip metadata (for saving editor edits)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: clipId } = await params;
    const body = await req.json();

    // Find the clip and verify ownership
    const clip = await prisma.clip.findUnique({
      where: { id: clipId },
      include: { video: true }
    });

    if (!clip) {
      return NextResponse.json({ error: "Clip not found" }, { status: 404 });
    }

    if (clip.video.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Update allowed fields
    const { title, hook, highlights, previewText } = body;

    const updatedClip = await prisma.clip.update({
      where: { id: clipId },
      data: {
        ...(title !== undefined && { title }),
        ...(hook !== undefined && { hook }),
        ...(highlights !== undefined && { highlights }),
        ...(previewText !== undefined && { previewText })
      }
    });

    console.log(`[API] Updated clip: ${clipId} with:`, { title, hook, highlights });

    return NextResponse.json({
      success: true,
      clip: {
        id: updatedClip.id,
        title: updatedClip.title,
        hook: updatedClip.hook,
        highlights: updatedClip.highlights
      }
    });

  } catch (error: any) {
    console.error("[API] Error updating clip:", error);
    return NextResponse.json(
      { error: "Failed to update clip" },
      { status: 500 }
    );
  }
}
