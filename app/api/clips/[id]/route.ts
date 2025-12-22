import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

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
