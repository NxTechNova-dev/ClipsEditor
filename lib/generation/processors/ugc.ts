/**
 * UGC Ad Processor
 * 
 * Handles the actual generation of UGC-style videos:
 * 1. Get face image from persona
 * 2. Generate TTS audio
 * 3. Generate talking head video
 * 4. Upload and save result
 */

import { prisma } from '@/lib/prisma';
import { GenerationStatus } from '@prisma/client';
import { storageService } from '@/lib/storage/storage.service';
import { incrementPersonaUsage } from '@/app/actions/ai-training';

// Verified Replicate models
const MODELS = {
    tts: "684bc3855b37866c0c65add2ff39c78f3dea3f4ff103a436465326e0f438d55e", // lucataco/xtts-v2
    sadTalker: "3aa3dac9353cc4d6bd62a8f95957bd844003b401ca4e4a9b33baa574c549d376", // cjwbw/sadtalker
    livePortrait: "fofr/live-portrait", // Higher quality talking head
};

const DEFAULT_VIDEO_MODEL = 'liveportrait';

interface UGCJob {
    id: string;
    userId: string;
    faceId: string | null;
    voiceId: string | null;
    templateCode: string | null;
    productInfo: any;
    script: any;
}

/**
 * Get Replicate API token from DB or environment
 */
async function getReplicateToken(): Promise<string | null> {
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
    console.log(`[UGC Processor] ${jobId}: ${step} (${progress}%)`);
}

/**
 * Create a Replicate prediction with retry logic
 */
async function createPrediction(
    apiToken: string,
    version: string,
    input: Record<string, any>,
    jobId: string,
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
            const retryAfter = parseInt(response.headers.get('retry-after') || '15');
            const waitTime = Math.max(retryAfter, 15) * 1000;
            console.log(`[UGC Processor] Rate limited, waiting ${waitTime / 1000}s...`);
            await updateProgress(jobId, -1, `Rate limited, retrying in ${waitTime / 1000}s...`);
            await new Promise(r => setTimeout(r, waitTime));
            continue;
        }

        const errorText = await response.text();
        throw new Error(`Replicate API error ${response.status}: ${errorText}`);
    }
    throw new Error("Replicate API rate limit exceeded after retries");
}

/**
 * Wait for Replicate prediction to complete
 */
async function waitForPrediction(
    predictionId: string,
    apiToken: string,
    jobId: string,
    startProgress: number,
    endProgress: number
): Promise<any> {
    const pollInterval = 2000;
    const maxAttempts = 150; // 5 minutes max

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        await new Promise(r => setTimeout(r, pollInterval));

        const response = await fetch(`https://api.replicate.com/v1/predictions/${predictionId}`, {
            headers: { "Authorization": `Bearer ${apiToken}` }
        });

        if (!response.ok) {
            throw new Error(`Failed to check prediction status: ${response.status}`);
        }

        const prediction = await response.json();

        // Calculate interpolated progress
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
 * Process UGC Ad generation
 */
export async function processUGCJob(jobId: string, job: UGCJob): Promise<void> {
    console.log(`[UGC Processor] Starting job ${jobId}`);

    // Get API token
    const replicateToken = await getReplicateToken();
    if (!replicateToken) {
        throw new Error("Replicate API token not configured. Please add it in Admin > AI Providers.");
    }

    await updateProgress(jobId, 5, 'Initializing...');

    // Get product info
    const productInfo = job.productInfo as any || {};
    const productName = productInfo.name || 'Product';
    const productBenefit = productInfo.benefits?.[0] || productInfo.description || '';

    // Get script
    let fullScript = '';
    if (job.script && Array.isArray(job.script)) {
        fullScript = job.script.map((s: any) => s.text).join(' ');
    } else if (typeof job.script === 'string') {
        fullScript = job.script;
    } else {
        fullScript = `Check out this amazing ${productName}! ${productBenefit}`;
    }

    // Get face image
    let faceImageUrl: string | null = null;
    if (job.faceId && !job.faceId.startsWith('stock_')) {
        const persona = await prisma.aIPersona.findUnique({
            where: { id: job.faceId }
        });
        if (persona && persona.type === 'FACE') {
            const data = persona.data as any;
            faceImageUrl = data?.mainImage || null;

            // Convert to full public URL
            if (faceImageUrl && !faceImageUrl.startsWith('http')) {
                const baseUrl = process.env.APP_URL || process.env.NEXTAUTH_URL || 'https://www.editur.ai';
                faceImageUrl = `${baseUrl}${faceImageUrl}`;
            }
            console.log(`[UGC Processor] Using face: ${faceImageUrl}`);
        }
    }

    await updateProgress(jobId, 10, 'Configuration ready');

    let resultVideoUrl: string;

    if (faceImageUrl) {
        // ============================================
        // TALKING HEAD GENERATION (TTS + Video)
        // ============================================

        await updateProgress(jobId, 15, 'Generating voice...');

        // Step 1: Generate TTS
        const ttsData = await createPrediction(
            replicateToken,
            MODELS.tts,
            {
                text: fullScript.substring(0, 400),
                language: "en",
                speaker: "https://replicate.delivery/pbxt/Jt79w0xsT64R1JsiJ0LQRL8UcWspg5J4RFrU6YwEKpOT1ukS/male.wav"
            },
            jobId
        );

        const ttsResult = await waitForPrediction(ttsData.id, replicateToken, jobId, 15, 40);
        const audioUrl = ttsResult.output;

        if (!audioUrl) {
            throw new Error("TTS generation failed - no audio output");
        }

        await updateProgress(jobId, 45, 'Generating UGC video...');

        // Step 2: Generate Talking Head Video
        let videoData: any;
        let usedModel = DEFAULT_VIDEO_MODEL;

        if (DEFAULT_VIDEO_MODEL === 'liveportrait') {
            try {
                console.log('[UGC Processor] Using LivePortrait model...');
                const response = await fetch('https://api.replicate.com/v1/predictions', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${replicateToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        version: MODELS.livePortrait,
                        input: {
                            face_image: faceImageUrl,
                            driving_audio: audioUrl,
                            output_format: "mp4"
                        }
                    })
                });

                if (response.ok) {
                    videoData = await response.json();
                } else {
                    console.log('[UGC Processor] LivePortrait failed, falling back to SadTalker');
                    usedModel = 'sadtalker';
                }
            } catch (e) {
                console.log('[UGC Processor] LivePortrait error, using SadTalker');
                usedModel = 'sadtalker';
            }
        }

        if (usedModel === 'sadtalker' || !videoData) {
            videoData = await createPrediction(
                replicateToken,
                MODELS.sadTalker,
                {
                    source_image: faceImageUrl,
                    driven_audio: audioUrl,
                    enhancer: "gfpgan",
                    preprocess: "full"
                },
                jobId
            );
        }

        const videoResult = await waitForPrediction(videoData.id, replicateToken, jobId, 45, 85);
        resultVideoUrl = typeof videoResult.output === 'string'
            ? videoResult.output
            : videoResult.output?.video || videoResult.output?.[0];

        if (!resultVideoUrl) {
            throw new Error("Video generation failed - no output");
        }

    } else {
        // ============================================
        // FACELESS UGC (Audio Only - placeholder)
        // ============================================
        throw new Error("Faceless UGC not yet implemented - please select a Face ID");
    }

    await updateProgress(jobId, 90, 'Saving video...');

    // Download and upload to our storage
    try {
        const videoResponse = await fetch(resultVideoUrl);
        if (videoResponse.ok) {
            const videoBuffer = Buffer.from(await videoResponse.arrayBuffer());
            const provider = await storageService.getProvider();
            const storagePath = `generated/${job.userId}/${jobId}.mp4`;
            const uploadResult = await provider.upload(videoBuffer, storagePath, 'video/mp4');
            resultVideoUrl = uploadResult.url;
        }
    } catch (downloadErr) {
        console.warn("[UGC Processor] Failed to download video, using remote URL");
    }

    // Track persona usage
    if (job.faceId && !job.faceId.startsWith('stock_')) {
        await incrementPersonaUsage(job.faceId);
    }
    if (job.voiceId) {
        await incrementPersonaUsage(job.voiceId);
    }

    // Mark complete
    await prisma.generatedVideo.update({
        where: { id: jobId },
        data: {
            status: GenerationStatus.COMPLETED,
            progress: 100,
            currentStep: 'Complete!',
            outputUrl: resultVideoUrl,
            finalDuration: Math.ceil(fullScript.length / 15), // Rough estimate
            creditsUsed: 8, // TTS + Video
            completedAt: new Date()
        }
    });

    console.log(`[UGC Processor] Job ${jobId} completed: ${resultVideoUrl}`);
}
