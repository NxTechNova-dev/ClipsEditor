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

    if (!skipStatusCheck) {
      const processingVideos = videos.filter(v =>
        (v.status === 'PROCESSING' || v.status === 'UPLOADING') && v.externalJobId
      );

      if (processingVideos.length > 0 && process.env.REPLICATE_API_TOKEN) {
        const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

        for (const video of processingVideos) {
          try {
            if (video.lastStatusCheck && (Date.now() - video.lastStatusCheck.getTime() < 5000)) continue;
            await prisma.video.update({ where: { id: video.id }, data: { lastStatusCheck: new Date() } });

            const prediction = await replicate.predictions.get(video.externalJobId!);

            if (prediction.status === 'succeeded') {
              const output = prediction.output;
              let vttContent = "";
              if (output.segments) {
                vttContent = formatVTT(output.segments);
              } else if (typeof output === 'string') {
                vttContent = "WEBVTT\n\n00:00:00.000 --> 00:10:00.000\n" + output;
              }

              // 1. Save VTT
              let subtitleUrl = "";
              if (vttContent) {
                const buffer = Buffer.from(vttContent);
                const fileName = `captions-${video.id}.vtt`;
                const provider = await storageService.getProvider();
                const upload = await provider.upload(buffer, `captions/${session.user.id}/${fileName}`, 'text/vtt');
                subtitleUrl = upload.url;
              }

              // 2. Save JSON (Word Timestamps)
              let wordTimestampUrl = "";
              if (output) {
                const buffer = Buffer.from(JSON.stringify(output));
                const fileName = `timestamps-${video.id}.json`;
                const provider = await storageService.getProvider();
                const upload = await provider.upload(buffer, `captions/${session.user.id}/${fileName}`, 'application/json');
                wordTimestampUrl = upload.url;
              }

              await prisma.video.update({
                where: { id: video.id },
                data: {
                  status: 'completed',
                  processedAt: new Date(),
                  subtitleUrl,
                  wordTimestampUrl,
                  hasSrt: true,
                  withCaptions: true,
                  hasWordTimestamps: true,
                  description: output.transcription || video.description
                }
              });
            } else if (prediction.status === 'failed' || prediction.status === 'canceled') {
              await prisma.video.update({
                where: { id: video.id },
                data: { status: 'failed', error: prediction.error?.toString() || "Processing Failed" }
              });
            }
          } catch (err) {
            console.error(`Error checking video ${video.id}:`, err);
          }
        }
      }
    }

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