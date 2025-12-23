import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import Replicate from 'replicate';
import { storageService } from '@/lib/storage/storage.service';

function formatVTT(segments: any[]) {
  return 'WEBVTT\n\n' + segments.map((s, i) => {
    const start = new Date(s.start * 1000).toISOString().substr(11, 12);
    const end = new Date(s.end * 1000).toISOString().substr(11, 12);
    return `${start} --> ${end}\n${s.text.trim()}`;
  }).join('\n\n');
}

export async function POST() {
  return NextResponse.json({ error: "Use /api/v1/videos/process for uploads" }, { status: 400 });
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const url = new URL(req.url);
    const page = parseInt(url.searchParams.get("page") || "1");
    let limit = parseInt(url.searchParams.get("limit") || "10");
    // Security: Enforce hard limit to prevent DoS
    if (limit > 50) limit = 50;
    if (limit < 1) limit = 10;
    const status = url.searchParams.get("status");
    const skipStatusCheck = url.searchParams.get("skipStatusCheck") === "true";

    const skip = (page - 1) * limit;
    const where = {
      userId: session.user.id,
      ...(status ? { status } : {})
    };

    const total = await prisma.video.count({ where });
    const videos = await prisma.video.findMany({
      where,
      orderBy: { uploadedAt: "desc" },
      skip,
      take: limit
    });

    /* 
    // POLLING DISABLED: Relying on Webhooks to prevent 429 Rate Limits
    if (!skipStatusCheck) {
      const processingVideos = videos.filter(v =>
        (v.status === 'PROCESSING' || v.status === 'UPLOADING') && v.externalJobId
      );

      if (processingVideos.length > 0 && process.env.REPLICATE_API_TOKEN) {
         // ... polling logic removed for stability ...
      }
    }
    */

    const finalVideos = await prisma.video.findMany({
      where,
      orderBy: { uploadedAt: "desc" },
      skip,
      take: limit
    });

    return NextResponse.json({
      videos: finalVideos,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) }
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}