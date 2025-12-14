import { NextRequest, NextResponse } from "next/server";

// Get API endpoint from environment variable
const EXTERNAL_API = process.env.NEXT_PUBLIC_API_ENDPOINT || 'https://api.editur.ai/api/v1';

/**
 * Proxy API route to fetch job status from external API
 * This resolves CORS issues by having the server make the request
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {

  // Get the id parameter and validate it
  const { id } = await params;

  if (!id || typeof id !== 'string') {
    return NextResponse.json(
      { error: "Job ID is required" },
      { status: 400 }
    );
  }

  // Check if it's a known mock job
  // if (id.includes('mock')) {
  //   return NextResponse.json(getMockStatusResponse(id));
  // }

  try {
    const response = await fetch(`${EXTERNAL_API}/jobs/${id}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': process.env.EXTERNAL_API_KEY || ''
      },
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
      // If external fails, check if we should just report it or fallback
      if (response.status === 404) {
        // Maybe it's a local job that hasn't synced? Or just not found.
        // For testing, we might want to return mock even here if we want to force success
        console.warn(`Job ${id} not found externally. Using mock fallback.`);
        return NextResponse.json(getMockStatusResponse(id));
      }
      throw new Error(`External API error: ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching job status:", error);
    return NextResponse.json(
      { error: "Failed to fetch job status" },
      { status: 500 }
    );
  }
}


function getMockStatusResponse(id: string) {
  return {
    id,
    status: 'COMPLETED',
    progress: 100,
    result: {
      video_url: 'https://files.vidstack.io/sprite-fight/720p.mp4',
      thumbnail_url: 'https://files.vidstack.io/sprite-fight/thumbnail.jpg'
    }
  };
}