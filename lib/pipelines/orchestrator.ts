
import { prisma } from "@/lib/prisma";
import { executePipelineStep } from "@/lib/pipelines/runner";
import { saveToLocalStorage } from "@/lib/storage/local-upload";
import { transliterateWordTimestamps } from "@/lib/transliteration";
import path from "path";
import fs from "fs";
import { spawn } from "child_process";

export interface PipelineStatusResult {
    status: string;
    progress?: number;
    message?: string;
    transcript?: any;
    clips?: any[];
    error?: string;
    // Pipeline artifacts for debugging
    audioUrl?: string | null;
    wordTimestampUrl?: string | null;
    clipsPlanUrl?: string | null;
    originalUrl?: string | null;
    title?: string | null;
}

function formatTranscript(data: any): string {
    let chunks = data.segments || data.word_segments || data.chunks;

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
    return data.text || JSON.stringify(data);
}

export async function checkVideoStatus(videoId: string): Promise<PipelineStatusResult> {
    try {
        const video = await prisma.video.findUnique({
            where: { id: videoId },
            include: { clips: true }
        });

        if (!video) {
            return { status: "NOT_FOUND", error: "Video not found" };
        }

        // Return immediately if in terminal state or intermediate analyzing
        // Note: ANALYZING is handled here to prevent re-triggering logic unless we want to poll analysis progress?
        // Currently Analysis is internal function call, so status route just returns 'ANALYZING' 
        // until 'COMPLETED' is set by the background worker.
        if (['COMPLETED', 'FAILED', 'ANALYZING'].includes(video.status)) {
            return {
                status: video.status,
                clips: video.clips,
                error: video.error || undefined,
                // Pipeline artifacts for debugging
                audioUrl: video.audioUrl,
                wordTimestampUrl: video.wordTimestampUrl,
                clipsPlanUrl: video.clipsPlanUrl,
                originalUrl: video.originalUrl,
                title: video.title
            };
        }

        if (!video.externalJobId) {
            return { status: video.status, message: "Waiting for external job ID..." };
        }

        let externalStatus = 'UNKNOWN';
        let transcriptData = null;
        const jobId = video.externalJobId;

        console.log(`[Orchestrator] Checking status for ${videoId} (External: ${jobId})...`);

        if (jobId.startsWith('FAL:')) {
            const falRequestId = jobId.replace('FAL:', '');
            const statusUrl = `https://queue.fal.run/fal-ai/fast-whisper/requests/${falRequestId}/status`;

            const provider = await prisma.aiProvider.findFirst({ where: { slug: 'fal-ai' } });
            const falKey = provider?.apiKey || process.env.FAL_KEY;

            try {
                const sRes = await fetch(statusUrl, { headers: { 'Authorization': `Key ${falKey}` } });
                if (sRes.ok) {
                    const sData = await sRes.json();
                    console.log(`[Orchestrator] Fal Status: ${sData.status}`);
                    if (sData.status === 'COMPLETED') {
                        externalStatus = 'TRANSCRIBED';
                        const resUrl = `https://queue.fal.run/fal-ai/fast-whisper/requests/${falRequestId}`;
                        const rRes = await fetch(resUrl, { headers: { 'Authorization': `Key ${falKey}` } });
                        if (rRes.ok) transcriptData = await rRes.json();
                    } else if (sData.status === 'IN_QUEUE' || sData.status === 'IN_PROGRESS') {
                        externalStatus = 'TRANSCRIBED_PROCESSING';
                    } else {
                        externalStatus = 'FAILED';
                    }
                } else {
                    console.error("[Orchestrator] Fal status check failed:", await sRes.text());
                }
            } catch (e) { console.error("Fal check exception", e); }

        } else if (jobId.startsWith('REPLICATE:')) {
            const repId = jobId.replace('REPLICATE:', '');
            // Fetch token from DB or fallback
            const provider = await prisma.aiProvider.findFirst({ where: { slug: 'replicate' } });
            const token = provider?.apiKey || process.env.REPLICATE_API_TOKEN;

            try {
                const repRes = await fetch(`https://api.replicate.com/v1/predictions/${repId}`, {
                    headers: { 'Authorization': `Token ${token}` }
                });
                if (repRes.ok) {
                    const rData = await repRes.json();
                    console.log(`[Orchestrator] Replicate Status: ${rData.status}`);
                    if (rData.status === 'succeeded') {
                        externalStatus = 'TRANSCRIBED';
                        transcriptData = rData.output;
                    }
                    else if (rData.status === 'failed' || rData.status === 'canceled') externalStatus = 'FAILED';
                    else externalStatus = 'TRANSCRIBED_PROCESSING';
                } else {
                    console.error("Replicate API Error", await repRes.text());
                }
            } catch (e) { console.error("Replicate check exception", e); }
        } else {
            console.warn(`[Orchestrator] Unknown Job Prefix: ${jobId}`);
            externalStatus = 'TRANSCRIBED_PROCESSING';
        }

        // Map internal status
        let mappedStatus = externalStatus;
        if (externalStatus === 'TRANSCRIBED_PROCESSING') mappedStatus = 'TRANSCRIBING';

        // --- ORCHESTRATION TRANSITION ---
        if (externalStatus === 'TRANSCRIBED' && transcriptData) {
            console.log(`[Orchestrator] Video ${videoId} transcribed. Triggering background analysis...`);

            // 1. Update DB to ANALYZING
            await prisma.video.update({
                where: { id: videoId },
                data: { status: 'ANALYZING' }
            });

            // 2. Trigger Background Work (Fire & Forget, or await using custom runner?)
            // We'll execute inline here but caught, so it runs "in background" relative to HTTP request which would have finished if we called this from route.
            // But since this is a library function, the caller decides whether to await or not.
            // For the script we want to await. For route we want to fire-forget.
            // We'll return a special flag or promise. 
            // Actually, let's keep it async here but the ROUTE will not await the whole thing if it takes too long? 
            // No, the route logic was IIFE. We should expose the "Advance" logic as a separate function.

            // Re-design: checkVideoStatus returns "READY_TO_ADVANCE" and data.
            // Caller calls `advancePipeline(videoId, transcriptData)`.

            return {
                status: 'ANALYZING',
                message: "Transcription complete. Starting analysis.",
                transcript: transcriptData
            };
        }

        // If status changed in DB (e.g. FAILED)
        if (mappedStatus !== 'UNKNOWN' && mappedStatus !== 'TRANSCRIBED' && mappedStatus !== video.status) {
            await prisma.video.update({
                where: { id: videoId },
                data: { status: mappedStatus }
            });
            return { status: mappedStatus };
        }

        // Fallback
        return {
            status: (mappedStatus === 'UNKNOWN' || mappedStatus === 'TRANSCRIBED') ? 'TRANSCRIBING' : mappedStatus
        };

    } catch (error: any) {
        console.error("Orchestrator Error:", error);
        return { status: "ERROR", error: error.message };
    }
}

export async function advancePipeline(videoId: string, transcriptData: any) {
    try {
        let video = await prisma.video.findUnique({ where: { id: videoId } });
        if (!video) return;

        console.log(`[Orchestrator] Advancing pipeline for ${videoId}...`);

        // Mark processing as started (for stale job detection)
        await prisma.video.update({
            where: { id: videoId },
            data: {
                processingStartedAt: new Date(),
                processingHeartbeat: new Date()
            } as any
        });

        // ========== STORAGE DIAGNOSTICS ==========
        // Import moved to top: getStorageBasePath
        const { getStorageBasePath } = await import('@/lib/storage/local-upload');
        const storagePath = getStorageBasePath();
        const uploadsPath = path.join(storagePath, 'uploads');
        const outputsPath = path.join(storagePath, 'outputs');
        const transcriptsPath = path.join(storagePath, 'uploads', 'transcripts');
        const plansPath = path.join(storagePath, 'uploads', 'plans');

        console.log('[Storage] Checking storage paths...');
        console.log(`  CWD: ${process.cwd()}`);
        console.log(`  Storage base: ${storagePath}`);
        console.log(`  Storage exists: ${fs.existsSync(storagePath)}`);
        console.log(`  Uploads exists: ${fs.existsSync(uploadsPath)}`);
        console.log(`  Outputs exists: ${fs.existsSync(outputsPath)}`);

        // Create directories if missing
        [storagePath, uploadsPath, transcriptsPath, plansPath, outputsPath].forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
                console.log(`  Created: ${dir}`);
            }
        });

        // Test write access
        const testFile = path.join(uploadsPath, '.write-test');
        try {
            fs.writeFileSync(testFile, 'test');
            fs.unlinkSync(testFile);
            console.log('[Storage] Write test PASSED');
        } catch (e: any) {
            console.error('[Storage] Write test FAILED:', e.message);
        }
        // ========== END DIAGNOSTICS ==========

        // Persist Transcript
        const jsonFileName = `transcript-${videoId}-${Date.now()}.json`;
        const jsonUrl = await saveToLocalStorage(JSON.stringify(transcriptData), jsonFileName, 'transcripts');
        console.log(`[Storage] Saved transcript: ${jsonUrl}`);

        // Extract detected language from Whisper response
        const detectedFromAi = transcriptData.language || transcriptData.detected_language || 'en';

        // Use user-specified language if available, otherwise fallback to AI detection
        // This is CRITICAL for mixed-language content where AI might detect 'en' but user specific 'ur'
        const finalLanguage = (video as any).language || detectedFromAi;

        const RTL_LANGUAGES = ['ar', 'ur', 'he', 'fa', 'ps', 'ku', 'sd', 'yi'];
        const textDirection = RTL_LANGUAGES.includes(finalLanguage) ? 'rtl' : 'ltr';

        console.log(`[Orchestrator] Language determination: User='${(video as any).language}', AI='${detectedFromAi}' -> Final='${finalLanguage}'`);
        console.log(`[Orchestrator] Direction: ${textDirection}`);

        await prisma.video.update({
            where: { id: videoId },
            data: {
                wordTimestampUrl: jsonUrl,
                hasWordTimestamps: true,
                withCaptions: true,
                subtitleUrl: jsonUrl, // Start with JSON, vtt can be generated/referenced if needed
                // Language support (cast to any as Prisma types may not be regenerated yet)
                language: finalLanguage,
                textDirection: textDirection,
                scriptType: (video as any).scriptType || 'native' // Use user preference or default
            } as any
        });

        // Romanization: If user selected 'roman' or 'both', OR if we auto-detect a language that benefits from romanization
        let userScriptType = (video as any).scriptType || 'native';

        // SMART DEFAULT: For languages like Urdu/Hindi where Romanization is preferred often, 
        // if the user left it as 'native' (default), we automatically upgrade to 'roman'.
        const AUTO_ROMANIZE_LANGS = ['ur', 'hi', 'ar', 'fa'];
        if (userScriptType === 'native' && AUTO_ROMANIZE_LANGS.includes(finalLanguage)) {
            console.log(`[Orchestrator] 🚀 Smart Auto-Correction: Upgrading scriptType from 'native' to 'roman' for language '${finalLanguage}'`);
            userScriptType = 'roman';

            // Update DB so the UI knows
            await prisma.video.update({
                where: { id: videoId },
                data: { scriptType: 'roman' }
            });
        }

        console.log(`[Orchestrator] Final scriptType to use: "${userScriptType}"`);

        let romanizedTranscriptData: any = null;

        if (userScriptType === 'roman' || userScriptType === 'both') {
            console.log(`[Orchestrator] *** STARTING ROMANIZATION for ${finalLanguage} ***`);
            console.log(`[Orchestrator] Transcript has ${transcriptData?.segments?.length || 0} segments`);

            // Wrap entire romanization in a 60-second timeout to prevent blocking
            const ROMANIZATION_TIMEOUT_MS = 120000; // 120 seconds max

            const romanizationPromise = (async () => {
                const startTime = Date.now();

                try {
                    const romanizedData = await transliterateWordTimestamps(transcriptData, finalLanguage);
                    const romanizationTime = Date.now() - startTime;
                    console.log(`[Orchestrator] Romanization completed in ${romanizationTime}ms`);

                    // Verify romanization actually produced different output
                    const originalSample = transcriptData?.text?.substring(0, 50) || '';
                    const romanizedSample = romanizedData?.text?.substring(0, 50) || '';
                    console.log(`[Orchestrator] Original:   "${originalSample}..."`);
                    console.log(`[Orchestrator] Romanized:  "${romanizedSample}..."`);

                    // Check if they are identical (indicates silent failure/no-op)
                    if (originalSample === romanizedSample && finalLanguage !== 'en') {
                        console.warn("[Orchestrator] Romanized text is identical to original. Skipping save.");
                        return false;
                    }

                    // Strict Latin Validation
                    // If user wanted 'roman', the output MUST be Latin.
                    // Check for common non-Latin ranges (Arabic, Hebrew, Devanagari, etc)
                    const NON_LATIN_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0900-\u097F]/;

                    // Check a sample of the output
                    const sampleCheck = romanizedData?.text?.substring(0, 500) || '';
                    if (NON_LATIN_REGEX.test(sampleCheck)) {
                        console.warn("[Orchestrator] Romanized output contains non-Latin characters. Transliteration likely failed.");
                        console.warn(`[Orchestrator] Sample invalid output: "${sampleCheck.substring(0, 100)}..."`);
                        return false; // Treat as failure
                    }

                    // Save romanized transcript
                    const romanFileName = `transcript-roman-${videoId}-${Date.now()}.json`;
                    const romanUrl = await saveToLocalStorage(JSON.stringify(romanizedData), romanFileName, 'transcripts');
                    console.log(`[Orchestrator] Romanized file saved: ${romanFileName}`);

                    // Update the local variable for LLM use
                    romanizedTranscriptData = romanizedData;

                    // Update video with romanized text URL AND force LTR direction
                    await prisma.video.update({
                        where: { id: videoId },
                        data: {
                            romanizedText: romanUrl,
                            textDirection: 'ltr'
                        }
                    });

                    console.log(`[Orchestrator] ✅ Romanized URL saved: ${romanUrl}`);
                    return true;
                } catch (err: any) {
                    console.error(`[Orchestrator] ❌ Transliteration threw error:`, err.message);
                    throw err; // Propagate to trigger the catch block below
                }
            })();

            const timeoutPromise = new Promise<boolean>((_, reject) => {
                setTimeout(() => {
                    reject(new Error(`Romanization timed out after ${ROMANIZATION_TIMEOUT_MS}ms`));
                }, ROMANIZATION_TIMEOUT_MS);
            });

            try {
                // Race between completion and timeout
                await Promise.race([romanizationPromise, timeoutPromise]);
            } catch (romanErr: any) {
                console.error(`[Orchestrator] ❌ ROMANIZATION FAILED/TIMED OUT:`, romanErr.message || romanErr);
                console.error(`[Orchestrator] Clearing invalid romanizedText reference...`);

                // CRITICIAL: If it failed, ensure we DON'T have a stale URL that points to wrong data
                // Note: We might want to keep the old one if we are re-running? 
                // But for now, failure means we don't have valid new romanization.
                // Actually, if we are in "update" loop, maybe not. 
                // But usually this runs on fresh ingestion.
                await prisma.video.update({
                    where: { id: videoId },
                    data: { romanizedText: null } // Clear it so UI falls back to native
                });
            }
        } else {
            console.log(`[Orchestrator] Skipping romanization (scriptType: ${userScriptType || 'native'})`);
        }

        // IMPORTANT: Re-fetch video to get the updated wordTimestampUrl for clip creation
        const updatedVideo = await prisma.video.findUnique({ where: { id: videoId } });
        if (!updatedVideo) {
            console.error(`[Orchestrator] Video ${videoId} not found after transcript update!`);
            return;
        }
        // Reassign the video reference with the updated one for the rest of the function
        video = updatedVideo;
        console.log(`[Orchestrator] Video refreshed. wordTimestampUrl: ${video.wordTimestampUrl}`);

        // 3. Intelligence (LLM) - Get Viral Segments
        console.log(`[Orchestrator] Running LLM Analysis...`);
        // Use Romanized transcript for LLM if available, so titles/hooks are in Latin
        const formattedTranscript = formatTranscript(romanizedTranscriptData || transcriptData);
        const result = await executePipelineStep('LONG_TO_SHORT', 'clip_selection', {
            transcript: formattedTranscript,
            minDuration: video.minClipDuration || 15,
            maxDuration: video.maxClipDuration || 60,
            numClips: video.numClipsRequested || 3
        });

        if (result && result.clips && Array.isArray(result.clips) && result.clips.length > 0) {
            console.log(`[Orchestrator] Found ${result.clips.length} viral clips. Starting local processing...`);

            // 3.5 Persist Clips Plan (LLM Output)
            const planFileName = `plan-${videoId}-${Date.now()}.json`;
            const planUrl = await saveToLocalStorage(JSON.stringify(result.clips), planFileName, 'plans');

            await prisma.video.update({
                where: { id: videoId },
                data: { clipsPlanUrl: planUrl }
            });

            // 4. Local Processing (The Muscle)
            try {
                const clipsInput = { clips: result.clips.map((c: any, i: number) => ({ ...c, id: i })) };
                // Use storage path for outputs
                const tempJsonPath = path.join(storagePath, 'uploads', `${videoId}_clips.json`);
                const outputDir = path.join(storagePath, 'outputs', videoId);

                // Ensure output dir exists
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                    console.log(`[Orchestrator] Created output directory: ${outputDir}`);
                }

                // Write Input JSON for Python
                fs.writeFileSync(tempJsonPath, JSON.stringify(clipsInput));
                console.log(`[Orchestrator] Wrote clips input JSON: ${tempJsonPath}`);

                // Resolve video path with multiple fallback attempts
                let videoAbsolutePath = '';
                const pathAttempts = [
                    // Try storage path first (Railway volume)
                    path.join(storagePath, 'uploads', path.basename(video.uploadPath || '')),
                    path.join(storagePath, video.uploadPath || ''),
                    // Try public path (local dev)
                    path.join(process.cwd(), video.uploadPath || ''),
                    path.join(process.cwd(), 'public', video.uploadPath || ''),
                    path.join(process.cwd(), 'public/uploads', path.basename(video.uploadPath || '')),
                    video.originalUrl?.startsWith('/')
                        ? path.join(process.cwd(), 'public', video.originalUrl)
                        : ''
                ].filter(Boolean);

                for (const attempt of pathAttempts) {
                    if (attempt && fs.existsSync(attempt)) {
                        videoAbsolutePath = attempt;
                        console.log(`[Orchestrator] Found video at: ${videoAbsolutePath}`);
                        break;
                    }
                }

                if (!videoAbsolutePath) {
                    const errorMsg = `Video file not found. Tried paths: ${pathAttempts.join(', ')}. Upload path: ${video.uploadPath}, Original URL: ${video.originalUrl}`;
                    console.error(`[Orchestrator] ${errorMsg}`);
                    await prisma.video.update({
                        where: { id: videoId },
                        data: { status: 'FAILED', error: `FFmpeg Error: ${errorMsg}` }
                    });
                    return;
                }

                // Construct Python Command
                const crf = video.crf || 18;
                const preset = 'fast'; // Changed from 'slow' for faster processing

                const pythonArgs = [
                    'scripts/process_clips.py',
                    '--video', videoAbsolutePath,
                    '--clips-json', tempJsonPath,
                    '--output-dir', outputDir,
                    '--crf', crf.toString(),
                    '--preset', preset,
                    '--save-intermediates'
                ];

                if (video.targetFps) pythonArgs.push('--fps', video.targetFps.toString());
                if (video.targetHeight) pythonArgs.push('--height', video.targetHeight.toString());
                if (video.aspectRatio && video.aspectRatio.includes(':')) {
                    pythonArgs.push('--aspect-ratio', video.aspectRatio);
                }

                // Cropping options (fields added in migration, use type assertion for IDE)
                const videoAny = video as any;
                const cropMode = videoAny.cropMode || 'dynamic';
                pythonArgs.push('--crop-mode', cropMode);

                if (cropMode === 'static' && videoAny.cropAlignment) {
                    pythonArgs.push('--crop-alignment', videoAny.cropAlignment);
                }

                if (cropMode === 'dynamic' && videoAny.frameAnalysisInterval) {
                    pythonArgs.push('--frame-interval', videoAny.frameAnalysisInterval.toString());
                }

                // Framing mode options
                const framingMode = videoAny.framingMode || 'AUTO_CROP';
                pythonArgs.push('--framing-mode', framingMode);

                if (videoAny.framingConfig) {
                    pythonArgs.push('--framing-config', JSON.stringify(videoAny.framingConfig));
                }

                if (videoAny.smartFps) {
                    pythonArgs.push('--smart-fps', videoAny.smartFps.toString());
                }

                // Calculate target dimensions from aspect ratio
                if (video.aspectRatio && video.aspectRatio.includes(':')) {
                    const [ratioW, ratioH] = video.aspectRatio.split(':').map(Number);
                    const targetHeight = video.targetHeight || 1920;
                    const targetWidth = Math.round(targetHeight * (ratioW / ratioH));
                    pythonArgs.push('--target-width', targetWidth.toString());
                }

                console.log("[Orchestrator] Spawning Python Worker:", pythonArgs.join(' '));

                const pythonProcess = spawn('python3', pythonArgs);

                // Collect Output with timeout
                const pythonDataChunks: Buffer[] = [];
                let pythonError = '';
                let pythonOutput = '';

                const processPromise = new Promise<void>((resolve, reject) => {
                    // 10 minute timeout for processing
                    const timeout = setTimeout(() => {
                        pythonProcess.kill('SIGTERM');
                        reject(new Error('Python process timed out after 10 minutes'));
                    }, 10 * 60 * 1000);

                    pythonProcess.stdout.on('data', (data: Buffer) => {
                        const str = data.toString();
                        pythonOutput += str;
                        process.stdout.write(`[Python] ${str}`);
                        pythonDataChunks.push(data);
                    });

                    pythonProcess.stderr.on('data', (data: any) => {
                        const str = data.toString();
                        pythonError += str;
                        console.log(`[Python Err] ${str}`);
                    });

                    pythonProcess.on('error', (err) => {
                        clearTimeout(timeout);
                        console.error("[Orchestrator] Failed to spawn Python process:", err);
                        reject(new Error(`Failed to spawn Python: ${err.message}`));
                    });

                    pythonProcess.on('close', (code: number) => {
                        clearTimeout(timeout);
                        if (code === 0) {
                            resolve();
                        } else {
                            reject(new Error(`Python exited with code ${code}. Stderr: ${pythonError.slice(-500)}`));
                        }
                    });
                });

                await processPromise;

                const pythonData = Buffer.concat(pythonDataChunks).toString();

                // Parse Python Result - look for JSON array in output
                const lines = pythonData.trim().split('\n');
                let processedClips: any[] = [];

                // Try to find JSON in the last lines of output
                for (let i = lines.length - 1; i >= Math.max(0, lines.length - 5); i--) {
                    try {
                        const parsed = JSON.parse(lines[i]);
                        if (Array.isArray(parsed)) {
                            processedClips = parsed;
                            break;
                        }
                    } catch (e) {
                        // Not JSON, continue
                    }
                }

                if (processedClips.length === 0) {
                    console.error("[Orchestrator] No clips in Python output. Full output:", pythonOutput.slice(-1000));
                    await prisma.video.update({
                        where: { id: videoId },
                        data: {
                            status: 'FAILED',
                            error: `FFmpeg produced 0 clips. Check if video file is valid. Stderr: ${pythonError.slice(-300)}`
                        }
                    });
                    return;
                }

                console.log(`[Orchestrator] Python produced ${processedClips.length} clips`);

                // 5. Store Results in DB
                for (const processed of processedClips) {
                    const meta = result.clips.find((c: any, i: number) => i === processed.id) || {};
                    // Use API storage route for clip URLs
                    const publicUrl = `/api/storage/outputs/${videoId}/${processed.filename}`;
                    let trimmedUrl = null;

                    if (processed.trimmed_filename) {
                        trimmedUrl = `/api/storage/outputs/${videoId}/${processed.trimmed_filename}`;
                    }

                    // Ensure width and height have valid values (especially for PRESERVE_FRAME)
                    const clipWidth = processed.width || 1080;  // Default 9:16 width
                    const clipHeight = processed.height || 1920; // Default 9:16 height

                    // Sanitize and truncate reason to prevent database errors
                    // Remove control characters, null bytes, and any problematic characters
                    const sanitizeString = (str: string | undefined | null): string | null => {
                        if (!str) return null;
                        return str
                            .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
                            .replace(/[^\x20-\x7E\u00A0-\uFFFF]/g, '') // Keep only printable chars
                            .trim()
                            .substring(0, 500);
                    };

                    const clipReason = sanitizeString(meta.reason);
                    const clipTitle = sanitizeString(meta.title) || `Clip ${processed.id}`;

                    // Calculate file size before DB insertion
                    const fullPath = path.join(outputDir, processed.filename);
                    const fileExists = fs.existsSync(fullPath);
                    const fileSize = fileExists ? fs.statSync(fullPath).size : 0; // Int (bytes)

                    try {
                        // DEBUG: Log video caption data
                        console.log(`[Orchestrator] Video caption data:`, {
                            videoId: video.id,
                            wordTimestampUrl: video.wordTimestampUrl,
                            hasWordTimestamps: video.hasWordTimestamps,
                            subtitleUrl: video.subtitleUrl
                        });

                        // Step 1: Create the Clip first (without nested renditions)
                        const newClip = await prisma.clip.create({
                            data: {
                                videoId: videoId,
                                title: clipTitle,
                                url: publicUrl,
                                trimmedUrl: trimmedUrl,
                                startTime: meta.start || 0,
                                endTime: meta.end || 0,
                                duration: (meta.end - meta.start) || 0,
                                filename: processed.filename,
                                reason: clipReason,
                                fileSize: String(fileSize),
                                hook: meta.hook || null,
                                highlights: meta.highlights || null,
                                processingId: video.externalJobId || undefined,
                                // Copy caption data from parent video
                                wordTimestampUrl: video.wordTimestampUrl,
                                hasWordTimestamps: video.hasWordTimestamps || false,
                                withCaptions: true, // Auto-generated clips have captions if parent has them
                                subtitleUrl: video.subtitleUrl || video.wordTimestampUrl, // Fallback to wordTimestamps

                                // Copy Language & Romanization metadata
                                // This is CRITICAL for maintaining the user's Romanization preference in the clips
                                language: (video as any).language,
                                scriptType: (video as any).scriptType,
                                textDirection: (video as any).textDirection,
                                romanizedText: (video as any).romanizedText
                            }
                        });

                        console.log(`[Orchestrator] Created clip ID: ${newClip.id}`);

                        // Step 2: Create renditions separately
                        await prisma.clipRendition.create({
                            data: {
                                clipId: newClip.id,
                                type: 'FRAMED',
                                url: publicUrl,
                                framingMode: processed.framing_mode || 'AUTO_CROP',
                                detectedMode: processed.detected_mode || null,
                                width: clipWidth,
                                height: clipHeight
                            }
                        });

                        // Create base trim rendition if available
                        if (processed.base_filename && trimmedUrl) {
                            await prisma.clipRendition.create({
                                data: {
                                    clipId: newClip.id,
                                    type: 'BASE_TRIM',
                                    url: trimmedUrl,
                                    framingMode: 'NONE',
                                    width: clipWidth,
                                    height: clipHeight
                                }
                            });
                        }

                        console.log(`[Orchestrator] Created renditions for clip: ${newClip.id}`);

                    } catch (dbError: any) {
                        console.error('=== FULL DATABASE ERROR ===');
                        console.error('Error message:', dbError.message);
                        console.error('Error code:', dbError.code);
                        console.error('Error meta:', JSON.stringify(dbError.meta, null, 2));
                        console.error('Data attempted:', JSON.stringify({
                            videoId, title: clipTitle, url: publicUrl,
                            framingMode: processed.framing_mode,
                            width: clipWidth, height: clipHeight
                        }, null, 2));
                        throw dbError; // Re-throw to maintain original behavior
                    }

                    // Verify file exists on disk
                    // Verify confirmation log
                    console.log(`[Orchestrator] Saved clip: ${meta.title} | File: ${fileExists ? 'EXISTS' : 'MISSING'} | Size: ${(fileSize / 1024 / 1024).toFixed(2)}MB`);
                }

                // Cleanup Temp JSON
                if (fs.existsSync(tempJsonPath)) fs.unlinkSync(tempJsonPath);

                // Final storage verification
                console.log('[Storage] Final verification:');
                const outputFiles = fs.readdirSync(outputDir);
                console.log(`  Output directory: ${outputDir}`);
                console.log(`  Files found: ${outputFiles.length}`);
                outputFiles.forEach(f => {
                    const fPath = path.join(outputDir, f);
                    const size = fs.existsSync(fPath) ? fs.statSync(fPath).size : 0;
                    console.log(`    - ${f} (${(size / 1024 / 1024).toFixed(2)}MB)`);
                });

                // MARK COMPLETED
                await prisma.video.update({
                    where: { id: videoId },
                    data: {
                        status: 'COMPLETED',
                        processingStartedAt: null,
                        processingHeartbeat: null,
                        processedAt: new Date()
                    } as any
                });
                console.log(`[Orchestrator] Video ${videoId} COMPLETED with ${processedClips.length} clips.`);

            } catch (ffmpegErr: any) {
                console.error("[Orchestrator] FFmpeg/Python Processing Failed:", ffmpegErr);
                await prisma.video.update({
                    where: { id: videoId },
                    data: {
                        status: 'FAILED',
                        error: `Video cutting failed: ${ffmpegErr.message?.slice(0, 500)}`,
                        processingStartedAt: null,
                        processingHeartbeat: null
                    } as any
                });
                return;
            }

        } else {
            console.warn("[Orchestrator] No clips found by LLM. Check transcript quality.");
            await prisma.video.update({
                where: { id: videoId },
                data: {
                    status: 'COMPLETED',
                    error: 'LLM found no suitable clips in the transcript',
                    processingStartedAt: null,
                    processingHeartbeat: null
                } as any
            });
        }
    } catch (err: any) {
        console.error("[Orchestrator] Background Processing Failed:", err);
        await prisma.video.update({
            where: { id: videoId },
            data: {
                status: 'FAILED',
                error: err.message || "Unknown processing error",
                processingStartedAt: null,
                processingHeartbeat: null
            } as any
        });
    }
}
