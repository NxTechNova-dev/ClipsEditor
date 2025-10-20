import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// DELETE request handler to clear all videos and clips for a user
export async function DELETE(request: NextRequest) {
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

    const userId = session.user.id;

    // Delete all videos (this will cascade delete all clips due to foreign key constraints)
    const result = await prisma.video.deleteMany({
      where: { userId },
    });

    return NextResponse.json(
      { 
        message: "All projects and clips deleted successfully",
        deletedCount: result.count
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error clearing all projects:", error);
    return NextResponse.json(
      { error: "An error occurred while deleting all projects" },
      { status: 500 }
    );
  }
}
