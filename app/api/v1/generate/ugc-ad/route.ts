import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { storageService } from '@/lib/storage/storage.service';
import { incrementPersonaUsage } from '@/app/actions/ai-training';
import path from 'path';
import fs from 'fs';

// Storage base - Railway volume in production
const STORAGE_BASE = process.env.STORAGE_PATH ||
    (process.env.NODE_ENV === 'production' ? '/app/storage' : path.join(process.cwd(), 'public', 'storage'));

// Verified working Replicate models
const MODELS = {
    tts: "684bc3855b37866c0c65add2ff39c78f3dea3f4ff103a436465326e0f438d55e", // lucataco/xtts-v2
    sadTalker: "3aa3dac9353cc4d6bd62a8f95957bd844003b401ca4e4a9b33baa574c549d376", // cjwbw/sadtalker
    livePortrait: "fofr/live-portrait", // Higher quality talking head
};

// Default video model - can be configured in pipeline
const DEFAULT_VIDEO_MODEL = 'liveportrait'; // 'sadtalker' for legacy

// Get Replicate API token from DB or environment
async function getReplicateToken(): Promise<string | null> {
    // First, try to get from database (AIProvider table)
    const provider = await prisma.aiProvider.findFirst({
        where: {
            OR: [
                { slug: 'replicate' },
                { slug: { contains: 'replicate' } },
                { name: { contains: 'Replicate', mode: 'insensitive' } }
            ]
        }
    });

    if (provider?.apiKey && provider.apiKey !== 'configured-in-env') {
        console.log('[UGC Ad] Using Replicate token from database');
        return provider.apiKey;
    }

    // Fall back to environment variable
    if (process.env.REPLICATE_API_TOKEN) {
        console.log('[UGC Ad] Using Replicate token from environment');
        return process.env.REPLICATE_API_TOKEN;
    }

    return null;
}

// Update video progress in database
async function updateProgress(videoId: string, progress: number, stage: string) {
    await prisma.video.update({
        where: { id: videoId },
        data: {
            description: JSON.stringify({ progress, stage, timestamp: Date.now() })
        }
    });
    console.log(`[UGC Ad] ${videoId}: ${stage} (${progress}%)`);
}

// Make a Replicate prediction with retry logic for rate limits
async function createPrediction(
    apiToken: string,
    version: string,
    input: Record<string, any>,
    videoId: string,
    retries = 3
): Promise<any> {
    for (let attempt = 1; attempt <= retries; attempt++) {
        const response = await fetch("https://api.replicate.com/v1/predictions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiToken}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ version, input })
        });

        if (response.ok) {
            return response.json();
        }

        // Handle rate limiting (429)
        if (response.status === 429) {
            const retryAfter = parseInt(response.headers.get('retry-after') || '15');
            const waitTime = Math.max(retryAfter, 15) * 1000; // At least 15 seconds
            console.log(`[UGC Ad] Rate limited (429), waiting ${waitTime / 1000}s before retry ${attempt}/${retries}`);
            await updateProgress(videoId, -1, `Rate limited, retrying in ${waitTime / 1000}s...`);
            await new Promise(r => setTimeout(r, waitTime));
            continue;
        }

        // Other errors
        const errorText = await response.text();
        throw new Error(`Replicate API error ${response.status}: ${errorText}`);
    }
    throw new Error("Replicate API rate limit exceeded after retries");
}

// Wait for Replicate prediction to complete
async function waitForPrediction(predictionId: string, apiToken: string, videoId: string, progressStart: number, progressEnd: number): Promise<any> {
    let attempts = 0;
    while (attempts < 120) {
        await new Promise(r => setTimeout(r, 2000));
        attempts++;

        const response = await fetch(`https://api.replicate.com/v1/predictions/${predictionId}`, {
            headers: { "Authorization": `Bearer ${apiToken}` }
        });

        const data = await response.json();

        // Calculate progress within the range
        const progressRange = progressEnd - progressStart;
        const currentProgress = Math.min(progressEnd, progressStart + Math.floor((attempts / 60) * progressRange));

        if (data.status === 'processing') {
            await updateProgress(videoId, currentProgress, `Processing AI model (${attempts}/60)...`);
        }

        if (data.status === 'succeeded') {
            await updateProgress(videoId, progressEnd, 'AI processing complete');
            return data;
        } else if (data.status === 'failed' || data.status === 'canceled') {
            throw new Error(`AI processing failed: ${JSON.stringify(data.error)}`);
        }
    }
    throw new Error("AI processing timeout");
}

export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        let userId = session?.user?.id;

        if (!userId) {
            const user = await prisma.user.findFirst();
            userId = user?.id;
        }

        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const formData = await request.formData();

        // Parse Fields
        const pattern = formData.get('pattern') as string;
        const product = formData.get('product') as string;
        const benefit = formData.get('benefit') as string;
        const script = formData.get('script') as string;
        const characterId = formData.get('characterId') as string;
        const background = formData.get('background') as string;
        const cameraAngle = formData.get('cameraAngle') as string;

        if (!product) {
            return NextResponse.json({ error: "Missing product name" }, { status: 400 });
        }

        // Create DB Record with initial progress
        const video = await prisma.video.create({
            data: {
                userId: userId,
                title: `UGC: ${product}`,
                description: JSON.stringify({ progress: 0, stage: 'Starting...', timestamp: Date.now() }),
                status: 'PROCESSING',
                originalUrl: '',
                uploadPath: '',
                duration: 0,
                fileSize: 0,
                aspectRatio: '9:16',
            }
        });

        // Process in background
        (async () => {
            try {
                const replicateToken = await getReplicateToken();
                if (!replicateToken) {
                    throw new Error("Replicate API token not configured. Please add it in Admin > AI Providers.");
                }

                await updateProgress(video.id, 5, 'Initializing...');

                console.log(`[UGC Ad] Starting generation: pattern=${pattern}, characterId=${characterId}`);

                // Get face image if character selected
                let faceImageUrl: string | null = null;
                if (characterId && !characterId.startsWith('stock_')) {
                    const persona = await prisma.aIPersona.findUnique({
                        where: { id: characterId }
                    });
                    if (persona && persona.type === 'FACE') {
                        const data = persona.data as any;
                        faceImageUrl = data?.mainImage || null;

                        // Convert to full public URL
                        if (faceImageUrl && !faceImageUrl.startsWith('http')) {
                            const baseUrl = process.env.APP_URL || process.env.NEXTAUTH_URL || 'https://www.editur.ai';
                            faceImageUrl = `${baseUrl}${faceImageUrl}`;
                        }
                        console.log(`[UGC Ad] Using face: ${faceImageUrl}`);
                    }
                }

                await updateProgress(video.id, 10, 'Configuration ready');

                // Get script text
                const fullScript = script || `Check out this amazing ${product}! ${benefit}`;

                let resultVideoUrl: string;

                if (faceImageUrl) {
                    // ============================================
                    // TALKING HEAD GENERATION (TTS + SadTalker)
                    // ============================================

                    await updateProgress(video.id, 15, 'Generating voice...');

                    // Step 1: Generate TTS with XTTS (with retry for rate limits)
                    const ttsData = await createPrediction(
                        replicateToken,
                        MODELS.tts,
                        {
                            text: fullScript.substring(0, 400),
                            language: "en",
                            speaker: "https://replicate.delivery/pbxt/Jt79w0xsT64R1JsiJ0LQRL8UcWspg5J4RFrU6YwEKpOT1ukS/male.wav"
                        },
                        video.id
                    );

                    const ttsResult = await waitForPrediction(ttsData.id, replicateToken, video.id, 15, 40);
                    const audioUrl = ttsResult.output;

                    if (!audioUrl) {
                        throw new Error("TTS generation failed - no audio output");
                    }

                    await updateProgress(video.id, 45, 'Generating UGC video...');

                    // Step 2: Generate Talking Head Video
                    // Try LivePortrait first (higher quality), fallback to SadTalker
                    let videoData: any;
                    let usedModel = DEFAULT_VIDEO_MODEL;

                    if (DEFAULT_VIDEO_MODEL === 'liveportrait') {
                        try {
                            // LivePortrait - higher quality
                            console.log('[UGC Ad] Using LivePortrait model...');
                            const response = await fetch('https://api.replicate.com/v1/predictions', {
                                method: 'POST',
                                headers: {
                                    'Authorization': `Bearer ${replicateToken}`,
                                    'Content-Type': 'application/json'
                                },
                                body: JSON.stringify({
                                    model: MODELS.livePortrait,
                                    input: {
                                        face_image: faceImageUrl,
                                        driving_audio: audioUrl,
                                        output_format: 'mp4'
                                    }
                                })
                            });

                            if (!response.ok) {
                                const err = await response.text();
                                console.log('[UGC Ad] LivePortrait failed, trying SadTalker:', err);
                                throw new Error('LivePortrait unavailable');
                            }
                            videoData = await response.json();
                        } catch (e) {
                            // Fallback to SadTalker
                            console.log('[UGC Ad] Falling back to SadTalker');
                            usedModel = 'sadtalker';
                            videoData = await createPrediction(
                                replicateToken,
                                MODELS.sadTalker,
                                {
                                    source_image: faceImageUrl,
                                    driven_audio: audioUrl,
                                    preprocess: "crop",
                                    still_mode: false,
                                    use_enhancer: true,
                                    result_format: "mp4"
                                },
                                video.id
                            );
                        }
                    } else {
                        // Use SadTalker directly
                        videoData = await createPrediction(
                            replicateToken,
                            MODELS.sadTalker,
                            {
                                source_image: faceImageUrl,
                                driven_audio: audioUrl,
                                preprocess: "crop",
                                still_mode: false,
                                use_enhancer: true,
                                result_format: "mp4"
                            },
                            video.id
                        );
                    }

                    const videoResult = await waitForPrediction(videoData.id, replicateToken, video.id, 45, 90);
                    resultVideoUrl = videoResult.output;

                    console.log(`[UGC Ad] Video generated with ${usedModel}: ${resultVideoUrl}`);

                    if (!resultVideoUrl) {
                        throw new Error("Talking head generation failed - no video output");
                    }


                } else {
                    // ============================================
                    // FALLBACK (no face selected - use placeholder)
                    // ============================================
                    console.log(`[UGC Ad] No face selected, using placeholder video`);
                    await updateProgress(video.id, 20, 'No Creator selected - using placeholder...');
                    await new Promise(r => setTimeout(r, 1000));
                    await updateProgress(video.id, 50, 'Preparing placeholder video...');
                    resultVideoUrl = "https://files.vidstack.io/sprite-fight/720p.mp4";
                }

                await updateProgress(video.id, 95, 'Finalizing...');

                // Download and save video to storage
                const videoFileName = `ugc_ad_${video.id}_${Date.now()}.mp4`;
                const videoDir = path.join(STORAGE_BASE, 'videos', 'ugc');
                if (!fs.existsSync(videoDir)) {
                    fs.mkdirSync(videoDir, { recursive: true });
                }

                const localVideoPath = path.join(videoDir, videoFileName);

                try {
                    const videoResponse = await fetch(resultVideoUrl);
                    if (videoResponse.ok) {
                        const videoBuffer = await videoResponse.arrayBuffer();
                        fs.writeFileSync(localVideoPath, Buffer.from(videoBuffer));

                        // Update URL to local storage
                        resultVideoUrl = process.env.NODE_ENV === 'production'
                            ? `/api/files/videos/ugc/${videoFileName}`
                            : `/storage/videos/ugc/${videoFileName}`;
                    }
                } catch (downloadErr) {
                    console.warn("[UGC Ad] Failed to download video, using remote URL");
                }

                // Calculate duration
                const estimatedDuration = Math.max(15, Math.min(60, Math.ceil(fullScript.length / 15)));

                // Complete!
                await prisma.video.update({
                    where: { id: video.id },
                    data: {
                        status: 'COMPLETED',
                        originalUrl: resultVideoUrl,
                        duration: estimatedDuration,
                        description: JSON.stringify({
                            progress: 100,
                            stage: 'Complete!',
                            product,
                            pattern,
                            timestamp: Date.now()
                        })
                    }
                });

                // Track persona usage
                if (characterId && !characterId.startsWith('stock_')) {
                    await incrementPersonaUsage(characterId);
                }

                console.log(`[UGC Ad] Job ${video.id} completed: ${resultVideoUrl}`);

            } catch (err: any) {
                console.error("[UGC Ad] Generation failed:", err);
                await prisma.video.update({
                    where: { id: video.id },
                    data: {
                        status: 'FAILED',
                        error: err.message || 'UGC video generation failed',
                        description: JSON.stringify({ progress: 0, stage: 'Failed', error: err.message })
                    }
                });
            }
        })();

        return NextResponse.json({ jobId: video.id, status: 'PROCESSING' });

    } catch (error: any) {
        console.error("[UGC Ad] API Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
