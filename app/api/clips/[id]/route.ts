import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// DELETE request handler
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Get the user session
    const session = await auth();

    // Check if user is authenticated
    if (!session || !session.user) {
      return NextResponse.json(
        { error: "Unauthorized access" },
        { status: 401 }
      );
    }

    const clipId = params.id;
    
    // Check if clip exists and get its video to verify ownership
    const clip = await prisma.clip.findUnique({
      where: { id: clipId },
      include: {
        video: {
          select: {
            userId: true
          }
        }
      }
    });

    if (!clip) {
      return NextResponse.json(
        { error: "Clip not found" },
        { status: 404 }
      );
    }

    // Check if user owns the video that the clip belongs to or is an admin
    if (clip.video.userId !== session.user.id && session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "You don't have permission to delete this clip" },
        { status: 403 }
      );
    }

    // Delete the clip
    await prisma.clip.delete({
      where: { id: clipId },
    });

    return NextResponse.json(
      { message: "Clip deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error deleting clip:", error);
    return NextResponse.json(
      { error: "An error occurred while deleting the clip" },
      { status: 500 }
    );
  }
}
