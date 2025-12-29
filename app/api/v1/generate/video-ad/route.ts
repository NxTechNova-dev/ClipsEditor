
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
    fluxSchnell: "black-forest-labs/flux-schnell",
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
        console.log('[Video Ad] Using Replicate token from database');
        return provider.apiKey;
    }

    // Fall back to environment variable
    if (process.env.REPLICATE_API_TOKEN) {
        console.log('[Video Ad] Using Replicate token from environment');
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
    console.log(`[Video Ad] ${videoId}: ${stage} (${progress}%)`);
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
            console.log(`[Video Ad] Rate limited (429), waiting ${waitTime / 1000}s before retry ${attempt}/${retries}`);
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
        const productName = formData.get('productName') as string;
        const scenesJson = formData.get('scenes') as string;
        const adType = formData.get('adType') as string;
        const characterId = formData.get('characterId') as string;
        const voiceId = formData.get('voiceId') as string | null; // Optional voice clone ID

        const logoFile = formData.get('logoFile') as File | null;
        const productShotFile = formData.get('productShotFile') as File | null;

        if (!scenesJson) return NextResponse.json({ error: "Missing scenes" }, { status: 400 });

        const scenes = JSON.parse(scenesJson);

        console.log(`[Video Ad] Starting: product=${productName}, adType=${adType}, character=${characterId}, voice=${voiceId || 'default'}`);

        // Create DB Record with initial progress
        const video = await prisma.video.create({
            data: {
                userId: userId!,
                title: `Ad: ${productName}`,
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

                // Upload assets
                let logoUrl: string | null = null;
                let productUrl: string | null = null;

                if (logoFile) {
                    const buffer = Buffer.from(await logoFile.arrayBuffer());
                    const provider = await storageService.getProvider();
                    const path = `ads/${video.id}/logo_${logoFile.name}`;
                    const result = await provider.upload(buffer, path, logoFile.type);
                    logoUrl = result.url;
                }

                if (productShotFile) {
                    const buffer = Buffer.from(await productShotFile.arrayBuffer());
                    const provider = await storageService.getProvider();
                    const path = `ads/${video.id}/product_${productShotFile.name}`;
                    const result = await provider.upload(buffer, path, productShotFile.type);
                    productUrl = result.url;
                }

                await updateProgress(video.id, 10, 'Assets uploaded');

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
                    }
                }

                // Combine scripts
                const fullScript = scenes.map((s: any) => s.script).join(" ").substring(0, 400);

                console.log(`[Video Ad] Processing: adType=${adType}, faceUrl=${faceImageUrl ? 'yes' : 'no'}`);

                let resultVideoUrl: string;

                // talking_head, mixed with face, or ugc_ad all use the talking head generation
                const useTalkingHead = (adType === 'talking_head' || adType === 'ugc_ad' || adType === 'mixed') && faceImageUrl;

                if (useTalkingHead) {
                    // ============================================
                    // TALKING HEAD GENERATION (TTS + SadTalker)
                    // ============================================

                    await updateProgress(video.id, 15, 'Generating voice...');

                    // Step 1: Generate TTS with XTTS (with retry for rate limits)
                    const ttsData = await createPrediction(
                        replicateToken,
                        MODELS.tts,
                        {
                            text: fullScript,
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

                    await updateProgress(video.id, 45, 'Generating talking head video...');

                    // Step 2: Generate Talking Head Video
                    // Try LivePortrait first (higher quality), fallback to SadTalker
                    let videoData: any;
                    let usedModel = DEFAULT_VIDEO_MODEL;

                    if (DEFAULT_VIDEO_MODEL === 'liveportrait') {
                        try {
                            // LivePortrait - higher quality
                            console.log('[Video Ad] Using LivePortrait model...');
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
                                console.log('[Video Ad] LivePortrait failed, trying SadTalker:', err);
                                throw new Error('LivePortrait unavailable');
                            }
                            videoData = await response.json();
                        } catch (e) {
                            // Fallback to SadTalker
                            console.log('[Video Ad] Falling back to SadTalker');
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

                    console.log(`[Video Ad] Video generated with ${usedModel}: ${resultVideoUrl}`);

                    if (!resultVideoUrl) {
                        throw new Error("Talking head generation failed - no video output");
                    }


                } else if (adType === 'faceless') {
                    // ============================================
                    // FACELESS VIDEO (Image generation)
                    // ============================================

                    await updateProgress(video.id, 20, 'Generating scene visuals...');

                    // Generate image for each scene
                    const scenePromises = scenes.slice(0, 4).map(async (scene: any, idx: number) => {
                        const prompt = `${scene.type} scene for ${productName}: ${scene.script.substring(0, 100)}. Cinematic, high quality, 9:16 vertical video frame, professional advertising.`;

                        const response = await fetch("https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions", {
                            method: "POST",
                            headers: {
                                "Authorization": `Bearer ${replicateToken}`,
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                input: {
                                    prompt: prompt,
                                    aspect_ratio: "9:16",
                                    num_outputs: 1
                                }
                            })
                        });

                        if (!response.ok) {
                            console.warn(`Image generation failed for scene ${idx}`);
                            return null;
                        }

                        const data = await response.json();
                        // Wait for completion
                        const result = await waitForPrediction(data.id, replicateToken, video.id, 20 + idx * 15, 35 + idx * 15);
                        return result.output?.[0] || result.output;
                    });

                    const sceneImages = (await Promise.all(scenePromises)).filter(Boolean);

                    // For now, return first image as placeholder
                    // Full implementation would combine images + TTS into video with FFmpeg
                    resultVideoUrl = sceneImages[0] || "https://files.vidstack.io/sprite-fight/720p.mp4";

                } else {
                    // ============================================
                    // FALLBACK (no face selected - use placeholder)
                    // ============================================
                    console.log(`[Video Ad] No face selected, using placeholder video`);
                    await updateProgress(video.id, 20, 'No Face ID selected - using placeholder...');
                    await new Promise(r => setTimeout(r, 1000)); // Brief delay for visibility
                    await updateProgress(video.id, 50, 'Preparing placeholder video...');
                    resultVideoUrl = "https://files.vidstack.io/sprite-fight/720p.mp4";
                }

                await updateProgress(video.id, 95, 'Finalizing...');

                // Download and save video to storage
                const videoFileName = `video_ad_${video.id}_${Date.now()}.mp4`;
                const videoDir = path.join(STORAGE_BASE, 'videos', 'ads');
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
                            ? `/api/files/videos/ads/${videoFileName}`
                            : `/storage/videos/ads/${videoFileName}`;
                    }
                } catch (downloadErr) {
                    console.warn("[Video Ad] Failed to download video, using remote URL");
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
                            productName,
                            adType,
                            sceneCount: scenes.length,
                            timestamp: Date.now()
                        })
                    }
                });

                // Track persona usage
                if (characterId) {
                    await incrementPersonaUsage(characterId);
                }
                if (voiceId) {
                    await incrementPersonaUsage(voiceId);
                }

                console.log(`[Video Ad] Job ${video.id} completed: ${resultVideoUrl}`);

            } catch (err: any) {
                console.error("[Video Ad] Generation failed:", err);
                await prisma.video.update({
                    where: { id: video.id },
                    data: {
                        status: 'FAILED',
                        error: err.message || 'Video generation failed',
                        description: JSON.stringify({ progress: 0, stage: 'Failed', error: err.message })
                    }
                });
            }
        })();

        return NextResponse.json({ jobId: video.id, status: 'PROCESSING' });

    } catch (error: any) {
        console.error("[Video Ad] API Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
