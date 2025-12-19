
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { executePipelineStep } from "@/lib/pipelines/runner";
import { saveToLocalStorage } from "@/lib/storage/local-upload";
import path from "path";

function formatTranscript(data: any): string {
    // Fal uses 'chunks', Replicate normally uses 'segments' or 'output.segments'
    // WhisperX output is typically { segments: [{ start, end, text, words: [] }] }

    // Check for WhisperX specific structure 
    let chunks = data.segments || data.word_segments || data.chunks;

    // If we have segments with nested words (WhisperX style), flatten them for detailed stats
    // or just use segments for the text block.
    // For LLM analysis, segment level is often better for context, but let's try to get precise timestamps if possible.

    // Flatten logic:
    if (data.segments && Array.isArray(data.segments) && data.segments[0]?.words) {
        chunks = data.segments.flatMap((s: any) => s.words || []);
    }

    if (chunks && Array.isArray(chunks)) {
        return chunks.map((c: any) => {
            const start = c.timestamp?.[0] || c.start || 0;
            const end = c.timestamp?.[1] || c.end || 0;
            const text = c.text || c.word || '';
            return `[${Number(start).toFixed(2)} - ${Number(end).toFixed(2)}] ${text}`;
        }).join('\n');
    }
    // Fallback to raw text
    return data.text || JSON.stringify(data);
}

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await auth();
        if (!session || !session.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id: videoId } = await params;

        const video = await prisma.video.findUnique({
            where: { id: videoId, userId: session.user.id }
        });

        if (!video) {
            return NextResponse.json({ error: "Video not found" }, { status: 404 });
        }

        // If completed already or Failed, return local status
        if (['COMPLETED', 'FAILED', 'ANALYZING'].includes(video.status)) {
            return NextResponse.json({
                success: true,
                data: {
                    status: video.status,
                    processingId: video.id
                }
            });
        }

        if (!video.externalJobId) {
            return NextResponse.json({
                success: true,
                data: { status: video.status, message: "Waiting for external job ID..." }
            });
        }

        // Check external API based on Provider detection
        let externalStatus = 'UNKNOWN';
        let transcriptData = null;

        const jobId = video.externalJobId || '';

        if (jobId.startsWith('FAL:')) {
            // Handle Fal.ai
            const falRequestId = jobId.replace('FAL:', '');
            const statusUrl = `https://queue.fal.run/fal-ai/fast-whisper/requests/${falRequestId}/status`;
            const falKey = process.env.FAL_KEY;

            try {
                const sRes = await fetch(statusUrl, {
                    headers: { 'Authorization': `Key ${falKey}` }
                });

                if (sRes.ok) {
                    const sData = await sRes.json();
                    if (sData.status === 'COMPLETED') {
                        externalStatus = 'TRANSCRIBED';
                        const resUrl = `https://queue.fal.run/fal-ai/fast-whisper/requests/${falRequestId}`;
                        const rRes = await fetch(resUrl, { headers: { 'Authorization': `Key ${falKey}` } });
                        if (rRes.ok) transcriptData = await rRes.json();
                    } else if (sData.status === 'IN_QUEUE' || sData.status === 'IN_PROGRESS') {
                        externalStatus = 'TRANSCRIBED_PROCESSING'; // Distinguish active processing
                    } else {
                        externalStatus = 'FAILED';
                    }
                }
            } catch (e) { console.error("Fal check failed", e); }

        } else if (jobId.startsWith('REPLICATE:')) {
            // Handle Replicate (WhisperX or Standard)
            // The ID is the prediction ID
            const repId = jobId.replace('REPLICATE:', '');

            try {
                const repRes = await fetch(`https://api.replicate.com/v1/predictions/${repId}`, {
                    headers: { 'Authorization': `Token ${process.env.REPLICATE_API_TOKEN}` }
                });
                if (repRes.ok) {
                    const rData = await repRes.json();
                    if (rData.status === 'succeeded') {
                        externalStatus = 'TRANSCRIBED';
                        transcriptData = rData.output; // WhisperX output structure
                    }
                    else if (rData.status === 'failed' || rData.status === 'canceled') externalStatus = 'FAILED';
                    else externalStatus = 'TRANSCRIBED_PROCESSING';
                }
                else {
                    console.error("Replicate API Error", await repRes.text());
                }
            } catch (e) { console.error("Replicate check failed", e); }
        } else {
            externalStatus = 'TRANSCRIBED_PROCESSING';
        }

        // Map TRANSCRIBED_PROCESSING back to TRANSCRIBING for DB/UI consistency
        if (externalStatus === 'TRANSCRIBED_PROCESSING') externalStatus = 'TRANSCRIBING';

        // --- ORCHESTRATION (Fire & Forget) ---
        if (externalStatus === 'TRANSCRIBED' && transcriptData) {
            console.log(`[Orchestrator] Video ${videoId} transcribed. Triggering background analysis...`);

            // 1. Update State to ANALYZING immediately
            await prisma.video.update({
                where: { id: videoId },
                data: {
                    status: 'ANALYZING',
                    // We can save transcript below, but let's do it in background to return faster
                }
            });

            // 2. Start Background Work
            (async () => {
                try {
                    // Persist Transcript
                    const jsonFileName = `transcript-${videoId}-${Date.now()}.json`;
                    const jsonUrl = await saveToLocalStorage(JSON.stringify(transcriptData), jsonFileName, 'transcripts');

                    await prisma.video.update({
                        where: { id: videoId },
                        data: {
                            wordTimestampUrl: jsonUrl,
                            hasWordTimestamps: true
                        }
                    });

                    // 3. Intelligence (LLM) - Get Viral Segments
                    const formattedTranscript = formatTranscript(transcriptData);
                    const result = await executePipelineStep('LONG_TO_SHORT', 'clip_selection', {
                        transcript: formattedTranscript
                    });

                    if (result && result.clips && Array.isArray(result.clips) && result.clips.length > 0) {
                        console.log(`[Orchestrator] Found ${result.clips.length} viral clips. Starting local processing...`);

                        // 4. Local Processing (The Muscle)
                        const clipsInput = { clips: result.clips.map((c: any, i: number) => ({ ...c, id: i })) };
                        const tempJsonPath = path.join(process.cwd(), 'public/uploads', `${videoId}_clips.json`);
                        const outputDir = path.join(process.cwd(), 'public/outputs', videoId);

                        // Ensure output dir exists
                        const fs = require('fs');
                        if (!fs.existsSync(outputDir)) {
                            fs.mkdirSync(outputDir, { recursive: true });
                        }

                        // Write Input JSON for Python
                        fs.writeFileSync(tempJsonPath, JSON.stringify(clipsInput));

                        // Construct Python Command
                        const crf = video.crf || 18;
                        const preset = 'slow';

                        const pythonArgs = [
                            'scripts/process_clips.py',
                            '--video', path.join(process.cwd(), video.uploadPath || ''),
                            '--clips-json', tempJsonPath,
                            '--output-dir', outputDir,
                            '--crf', crf.toString(),
                            '--preset', preset
                        ];

                        if (video.targetFps) pythonArgs.push('--fps', video.targetFps.toString());
                        if (video.targetHeight) pythonArgs.push('--height', video.targetHeight.toString());

                        // Resolve absolute path for video if needed
                        const videoAbsolutePath = path.join(process.cwd(), video.uploadPath || '');
                        pythonArgs[2] = videoAbsolutePath;

                        console.log("[Orchestrator] Spawning Python Worker:", pythonArgs.join(' '));

                        const { spawn } = require('child_process');
                        const pythonProcess = spawn('python3', pythonArgs);

                        // Collect Output
                        const pythonDataChunks: Buffer[] = [];
                        let pythonError = '';

                        await new Promise<void>((resolve, reject) => {
                            pythonProcess.stdout.on('data', (data: Buffer) => pythonDataChunks.push(data));
                            pythonProcess.stderr.on('data', (data: any) => {
                                const str = data.toString();
                                pythonError += str;
                                console.log(`[Python Worker] ${str}`);
                            });

                            pythonProcess.on('close', (code: number) => {
                                if (code === 0) resolve();
                                else reject(new Error(`Python processed failed with code ${code}: ${pythonError}`));
                            });
                        });

                        const pythonData = Buffer.concat(pythonDataChunks).toString();

                        // Parse Python Result
                        const lines = pythonData.trim().split('\n');
                        const lastLine = lines[lines.length - 1];
                        let processedClips = [];

                        try {
                            processedClips = JSON.parse(lastLine);
                        } catch (e) {
                            console.error("Failed to parse Python output", e);
                        }

                        // 5. Store Results in DB
                        for (const processed of processedClips) {
                            const meta = result.clips.find((c: any, i: number) => i === processed.id) || {};
                            const publicUrl = `/outputs/${videoId}/${processed.filename}`;

                            await prisma.clip.create({
                                data: {
                                    videoId: videoId,
                                    title: meta.title || `Clip ${processed.id}`,
                                    url: publicUrl,
                                    startTime: meta.start || 0,
                                    endTime: meta.end || 0,
                                    duration: (meta.end - meta.start) || 0,
                                    filename: processed.filename,
                                    reason: meta.reason,
                                    processingId: video.externalJobId
                                }
                            });
                        }

                        // Cleanup Temp JSON
                        if (fs.existsSync(tempJsonPath)) fs.unlinkSync(tempJsonPath);

                        // MARK COMPLETED
                        await prisma.video.update({ where: { id: videoId }, data: { status: 'COMPLETED' } });

                    } else {
                        console.warn("[Orchestrator] No clips found by LLM.");
                        // Still complete? Or failed?
                        await prisma.video.update({ where: { id: videoId }, data: { status: 'COMPLETED' } });
                    }
                } catch (err) {
                    console.error("[Orchestrator] Background Processing Failed:", err);
                    await prisma.video.update({ where: { id: videoId }, data: { status: 'FAILED' } });
                }
            })();

            // Return ANALYZING immediately
            return NextResponse.json({
                success: true,
                data: {
                    status: 'ANALYZING',
                    processingId: video.id
                }
            });
        }

        // Update DB Status if changed (and not analyzed/completed)
        if (externalStatus !== 'UNKNOWN' && externalStatus !== 'TRANSCRIBED' && externalStatus !== video.status) {
            await prisma.video.update({
                where: { id: videoId },
                data: { status: externalStatus }
            });
        }

        return NextResponse.json({
            success: true,
            data: {
                status: (externalStatus === 'UNKNOWN' || externalStatus === 'TRANSCRIBED') ? 'TRANSCRIBING' : externalStatus,
                processingId: video.id
            }
        });

    } catch (error: any) {
        console.error("Error in status check:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
