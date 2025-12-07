import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

const API_ENDPOINT = process.env.NEXT_PUBLIC_API_ENDPOINT || 'http://localhost:8000';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ processing_id: string }> }
) {
  try {
    const session = await auth();

    if (!session || !session.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { processing_id } = await params;

    const response = await fetch(
      `${API_ENDPOINT}/api/faceless-video/status/${processing_id}`
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: result.detail || "Failed to get status" },
        { status: response.status }
      );
    }

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Error fetching faceless video status:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
