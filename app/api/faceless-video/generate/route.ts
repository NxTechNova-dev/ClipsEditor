import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

const API_ENDPOINT = process.env.NEXT_PUBLIC_API_ENDPOINT || 'http://localhost:8000';

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    
    if (!session || !session.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const data = await req.json();
    
    // Validate required fields
    if (!data.story_title || !data.story_category) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Forward request to backend API
    const formData = new URLSearchParams();
    formData.append('story_title', data.story_title);
    formData.append('story_description', data.story_description || '');
    formData.append('story_content', data.story_content || '');
    formData.append('story_category', data.story_category);
    formData.append('image_style', data.image_style || 'photorealistic');
    formData.append('voice_id', data.voice_id || 'alloy');
    formData.append('aspect_ratio', data.aspect_ratio || '9:16');

    const response = await fetch(`${API_ENDPOINT}/api/faceless-video/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString()
    });

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: result.detail || "Failed to generate faceless video" },
        { status: response.status }
      );
    }

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Error generating faceless video:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
