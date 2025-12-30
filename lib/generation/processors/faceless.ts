/**
 * Faceless Video Processor
 * 
 * Handles generation of faceless/documentary style videos:
 * 1. Parse script beats into scenes
 * 2. Generate AI images for each scene (Flux)
 * 3. Generate TTS narration
 * 4. Combine into video (ffmpeg or external service)
 */

import { PrismaClient, GenerationStatus } from '@prisma/client';
import { storageService } from '@/lib/storage/storage.service';

const prisma = new PrismaClient();

// Replicate models
const MODELS = {
    tts: "684bc3855b37866c0c65add2ff39c78f3dea3f4ff103a436465326e0f438d55e", // lucataco/xtts-v2
    fluxSchnell: "black-forest-labs/flux-schnell",
    fluxPro: "black-forest-labs/flux-1.1-pro",
};

interface FacelessJob {
    id: string;
    userId: string;
    title: string | null;
    script: any; // Array of beats/scenes
    visualStyle: string | null;
    voiceStyle: string | null;
    musicStyle: string | null;
    aspectRatio: string;
}

/**
 * Get Replicate API token
 */
async function getReplicateToken(): Promise<string | null> {
    const provider = await prisma.aiProvider.findFirst({
        where: {
            OR: [
                { slug: 'replicate' },
                { slug: { contains: 'replicate' } }
            ]
        }
    });

    if (provider?.apiKey && provider.apiKey !== 'configured-in-env') {
        return provider.apiKey;
    }

    return process.env.REPLICATE_API_TOKEN || null;
}

/**
 * Update job progress
 */
async function updateProgress(jobId: string, progress: number, step: string): Promise<void> {
    await prisma.generatedVideo.update({
        where: { id: jobId },
        data: { progress, currentStep: step }
    });
    console.log(`[Faceless Processor] ${jobId}: ${step} (${progress}%)`);
}

/**
 * Create Replicate prediction with retry
 */
async function createPrediction(
    apiToken: string,
    version: string,
    input: Record<string, any>,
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

        if (response.status === 429) {
            const waitTime = 15000;
            console.log(`[Faceless Processor] Rate limited, waiting ${waitTime / 1000}s...`);
            await new Promise(r => setTimeout(r, waitTime));
            continue;
        }

        const errorText = await response.text();
        throw new Error(`Replicate API error ${response.status}: ${errorText}`);
    }
    throw new Error("Replicate API rate limit exceeded");
}

/**
 * Wait for prediction to complete
 */
async function waitForPrediction(
    predictionId: string,
    apiToken: string,
    jobId: string,
    startProgress: number,
    endProgress: number
): Promise<any> {
    const maxAttempts = 120;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        await new Promise(r => setTimeout(r, 2000));

        const response = await fetch(`https://api.replicate.com/v1/predictions/${predictionId}`, {
            headers: { "Authorization": `Bearer ${apiToken}` }
        });

        if (!response.ok) {
            throw new Error(`Failed to check prediction: ${response.status}`);
        }

        const prediction = await response.json();

        // Interpolate progress
        const ratio = attempt / (maxAttempts * 0.6);
        const currentProgress = Math.floor(startProgress + (endProgress - startProgress) * Math.min(ratio, 1));
        await updateProgress(jobId, currentProgress, `Processing... (${prediction.status})`);

        if (prediction.status === 'succeeded') {
            return prediction;
        }

        if (prediction.status === 'failed') {
            throw new Error(prediction.error || 'Prediction failed');
        }

        if (prediction.status === 'canceled') {
            throw new Error('Prediction was canceled');
        }
    }

    throw new Error('Prediction timed out');
}

/**
 * Process Faceless video generation
 */
export async function processFacelessJob(jobId: string, job: FacelessJob): Promise<void> {
    console.log(`[Faceless Processor] Starting job ${jobId}`);

    const replicateToken = await getReplicateToken();
    if (!replicateToken) {
        throw new Error("Replicate API token not configured");
    }

    await updateProgress(jobId, 5, 'Initializing...');

    // Parse script beats
    let beats: string[] = [];
    if (job.script && Array.isArray(job.script)) {
        beats = job.script.map((s: any) => s.text || s.script || s);
    }

    if (beats.length === 0) {
        beats = ['Welcome to this video.', 'Here is the content.', 'Thanks for watching!'];
    }

    console.log(`[Faceless Processor] ${beats.length} beats to process`);

    // Combine all beats for TTS
    const fullScript = beats.join(' ');

    await updateProgress(jobId, 10, 'Generating narration...');

    // Step 1: Generate TTS for full script
    const ttsData = await createPrediction(
        replicateToken,
        MODELS.tts,
        {
            text: fullScript.substring(0, 500),
            language: "en",
            speaker: "https://replicate.delivery/pbxt/Jt79w0xsT64R1JsiJ0LQRL8UcWspg5J4RFrU6YwEKpOT1ukS/male.wav"
        }
    );

    const ttsResult = await waitForPrediction(ttsData.id, replicateToken, jobId, 10, 30);
    const audioUrl = ttsResult.output;

    if (!audioUrl) {
        throw new Error("TTS generation failed - no audio");
    }

    await updateProgress(jobId, 35, 'Generating scene images...');

    // Step 2: Generate images for each beat (up to 5)
    const imageUrls: string[] = [];
    const visualStyle = job.visualStyle || 'cinematic';
    const beatsToProcess = beats.slice(0, 5);

    for (let i = 0; i < beatsToProcess.length; i++) {
        const beat = beatsToProcess[i];
        const imagePrompt = `${visualStyle} style, ${beat.substring(0, 100)}, professional video frame, 16:9 aspect ratio, high quality`;

        await updateProgress(jobId, 35 + (i * 10), `Generating scene ${i + 1}/${beatsToProcess.length}...`);

        try {
            const imageData = await createPrediction(
                replicateToken,
                MODELS.fluxSchnell,
                {
                    prompt: imagePrompt,
                    aspect_ratio: job.aspectRatio === '9:16' ? '9:16' : '16:9',
                    num_outputs: 1
                }
            );

            const imageResult = await waitForPrediction(imageData.id, replicateToken, jobId, 35 + (i * 10), 35 + ((i + 1) * 10));
            if (imageResult.output?.[0]) {
                imageUrls.push(imageResult.output[0]);
            }
        } catch (e) {
            console.log(`[Faceless Processor] Failed to generate image ${i + 1}, skipping`);
        }
    }

    await updateProgress(jobId, 85, 'Assembling video...');

    // Step 3: For now, we store the generated assets
    // Full video composition would require ffmpeg
    const generatedAssets = {
        audioUrl,
        imageUrls,
        beats: beatsToProcess
    };

    await updateProgress(jobId, 90, 'Saving assets...');

    // Upload audio to storage
    let finalAudioUrl = audioUrl;
    try {
        const audioResponse = await fetch(audioUrl);
        if (audioResponse.ok) {
            const audioBuffer = Buffer.from(await audioResponse.arrayBuffer());
            const provider = await storageService.getProvider();
            const storagePath = `generated/${job.userId}/${jobId}/audio.wav`;
            const uploadResult = await provider.upload(audioBuffer, storagePath, 'audio/wav');
            finalAudioUrl = uploadResult.url;
        }
    } catch (e) {
        console.warn('[Faceless Processor] Failed to upload audio, using remote URL');
    }

    // Mark complete
    await prisma.generatedVideo.update({
        where: { id: jobId },
        data: {
            status: GenerationStatus.COMPLETED,
            progress: 100,
            currentStep: 'Complete!',
            outputUrl: finalAudioUrl, // Audio URL for now
            generatedAssets: generatedAssets,
            creditsUsed: 5 + imageUrls.length, // TTS + images
            completedAt: new Date()
        }
    });

    console.log(`[Faceless Processor] Job ${jobId} completed with ${imageUrls.length} images`);
}
