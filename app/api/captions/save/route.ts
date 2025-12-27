
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { saveToLocalStorage, getStorageFilePath } from "@/lib/storage/local-upload";
import fs from "fs";

export async function POST(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await req.json();
        const { videoId, clipId, segments, urlType } = body; // urlType = 'native' | 'roman'

        if ((!videoId && !clipId) || !segments) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        // Determine which record to check ownership
        let record;
        if (clipId) {
            record = await prisma.clip.findUnique({
                where: { id: clipId },
                include: { video: true }
            });
            if (record && record.video.userId !== session.user.id) {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
        } else {
            record = await prisma.video.findUnique({ where: { id: videoId } });
            if (record && record.userId !== session.user.id) {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
        }

        if (!record) {
            return NextResponse.json({ error: "Record not found" }, { status: 404 });
        }

        // Determine the URL to update
        let targetUrl = '';
        if (urlType === 'roman') {
            targetUrl = (record as any).romanizedText;
        } else {
            targetUrl = record.wordTimestampUrl || (record as any).subtitleUrl;
        }

        if (!targetUrl) {
            // Fallback: If no URL exists, we cannot update.
            // (Ideally we would create a new file, but simpler to error for now)
            console.error("[CaptionsAPI] No target URL found to update");
            return NextResponse.json({ error: "No caption file associated with this media" }, { status: 400 });
        }

        // We need to resolve the URL to a physical path to overwrite it
        // OR simply use saveToLocalStorage with the existing filename to "overwrite"
        // Extract filename from URL
        const fileName = targetUrl.split('/').pop();
        if (!fileName) {
            return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
        }

        console.log(`[CaptionsAPI] Overwriting caption file: ${fileName} (Type: ${urlType})`);

        // Reconstruct the full JSON structure
        // We expect 'segments' field in body to be the full new segments array or { segments: [...] }
        // Standardize: Wrapper should be { text: "...", segments: [...] }
        // For simplicity, we might just save what the frontend sends if it's the full JSON

        // But usually frontend sends just the segments for editing.
        // Let's load the existing file first to preserve other fields?
        // Actually, overwrite is safer to ensure sync with frontend state.

        const newJsonContent = {
            version: "1.0",
            savedAt: new Date().toISOString(),
            segments: segments
        };

        const newUrl = await saveToLocalStorage(JSON.stringify(newJsonContent), fileName, 'transcripts');

        return NextResponse.json({
            success: true,
            url: newUrl
        });

    } catch (error: any) {
        console.error("[CaptionsAPI] Save error:", error);
        return NextResponse.json({ error: "Failed to save captions" }, { status: 500 });
    }
}
