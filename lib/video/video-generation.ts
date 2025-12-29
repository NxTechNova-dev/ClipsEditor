/**
 * Video Generation Service
 * Supports multiple models: SadTalker, LivePortrait, Hedra, Veo 3.1
 */

import { prisma } from '@/lib/prisma';

// Type definitions
export interface VideoModelConfig {
    id: string;
    name: string;
    provider: string;
    version?: string;
    model?: string;
    quality: number;
    requiresExternalTTS: boolean;
    description: string;
}

export interface TTSModelConfig {
    id: string;
    name: string;
    provider: string;
    version?: string;
    supportsCloning: boolean;
    description: string;
}

// Model configurations
export const VIDEO_MODELS: Record<string, VideoModelConfig> = {
    sadtalker: {
        id: 'sadtalker',
        name: 'SadTalker',
        provider: 'replicate',
        version: '3aa3dac9353cc4d6bd62a8f95957bd844003b401ca4e4a9b33baa574c549d376',
        quality: 2,
        requiresExternalTTS: true,
        description: 'Basic talking head animation'
    },
    liveportrait: {
        id: 'liveportrait',
        name: 'LivePortrait',
        provider: 'replicate',
        model: 'fofr/live-portrait',
        quality: 4,
        requiresExternalTTS: true,
        description: 'High quality expressive animation'
    },
    hedra: {
        id: 'hedra',
        name: 'Hedra',
        provider: 'hedra',
        quality: 5,
        requiresExternalTTS: false, // Has built-in TTS
        description: 'Premium realistic video generation'
    },
    veo3: {
        id: 'veo3',
        name: 'Veo 3.1',
        provider: 'google',
        quality: 5,
        requiresExternalTTS: false, // Has native audio
        description: 'Google video generation with native audio'
    }
};

export const TTS_MODELS: Record<string, TTSModelConfig> = {
    xtts: {
        id: 'xtts',
        name: 'XTTS v2',
        provider: 'replicate',
        version: '684bc3855b37866c0c65add2ff39c78f3dea3f4ff103a436465326e0f438d55e',
        supportsCloning: false,
        description: 'Default TTS voice'
    },
    elevenlabs: {
        id: 'elevenlabs',
        name: 'ElevenLabs',
        provider: 'elevenlabs',
        supportsCloning: true,
        description: 'High quality with voice cloning'
    },
    veo_native: {
        id: 'veo_native',
        name: 'Veo Native Audio',
        provider: 'google',
        supportsCloning: false,
        description: 'Built-in Veo audio (only with Veo video)'
    }
};


export interface VideoGenerationOptions {
    faceImageUrl: string;
    audioUrl?: string;
    script?: string;
    videoModelId?: string;
    ttsModelId?: string;
    voiceCloneId?: string; // User's cloned voice ID
}

export interface VideoGenerationResult {
    videoUrl: string;
    audioUrl?: string;
    model: string;
    duration?: number;
}

/**
 * Get configured video model from pipeline
 */
export async function getConfiguredVideoModel(featureKey: string): Promise<VideoModelConfig> {
    const pipeline = await prisma.featurePipeline.findFirst({
        where: { featureKey }
    });

    if (pipeline?.config && typeof pipeline.config === 'object') {
        const config = pipeline.config as any;
        const videoStep = config.steps?.find((s: any) =>
            s.id === 'video_generation' || s.id === 'talking_head'
        );

        if (videoStep?.config?.modelId) {
            const modelId = videoStep.config.modelId;
            return VIDEO_MODELS[modelId as keyof typeof VIDEO_MODELS] || VIDEO_MODELS.liveportrait;
        }
    }

    // Default to LivePortrait
    return VIDEO_MODELS.liveportrait;
}

/**
 * Get configured TTS model from pipeline
 */
export async function getConfiguredTTSModel(featureKey: string): Promise<TTSModelConfig> {
    const pipeline = await prisma.featurePipeline.findFirst({
        where: { featureKey }
    });

    if (pipeline?.config && typeof pipeline.config === 'object') {
        const config = pipeline.config as any;
        const ttsStep = config.steps?.find((s: any) =>
            s.id === 'tts_generation' || s.id === 'voiceover'
        );

        if (ttsStep?.config?.modelId) {
            const modelId = ttsStep.config.modelId;
            return TTS_MODELS[modelId as keyof typeof TTS_MODELS] || TTS_MODELS.xtts;
        }
    }

    // Default to XTTS
    return TTS_MODELS.xtts;
}

/**
 * Get user's voice clones
 */
export async function getUserVoiceClones(userId: string) {
    return prisma.aIPersona.findMany({
        where: {
            userId,
            type: 'VOICE',
            status: 'READY'
        },
        orderBy: { createdAt: 'desc' }
    });
}

/**
 * Generate TTS audio with optional voice clone
 */
export async function generateTTS(
    text: string,
    ttsModel: TTSModelConfig,
    voiceCloneId?: string,
    apiKeys?: { replicate?: string; elevenlabs?: string }
): Promise<string> {

    // If using ElevenLabs with voice clone
    if (ttsModel.id === 'elevenlabs' && apiKeys?.elevenlabs) {
        return generateElevenLabsTTS(text, voiceCloneId, apiKeys.elevenlabs);
    }

    // Default: XTTS via Replicate
    if (apiKeys?.replicate) {
        return generateXTTSTTS(text, apiKeys.replicate);
    }

    throw new Error('No TTS API key configured');
}

/**
 * XTTS TTS via Replicate
 */
async function generateXTTSTTS(text: string, apiKey: string): Promise<string> {
    const response = await fetch('https://api.replicate.com/v1/predictions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Prefer': 'wait'
        },
        body: JSON.stringify({
            version: TTS_MODELS.xtts.version,
            input: {
                text: text.substring(0, 500),
                language: 'en',
                speaker: 'https://replicate.delivery/pbxt/Jt79w0xsT64R1JsiJ0LQRL8UcWspg5J4RFrU6YwEKpOT1ukS/male.wav'
            }
        })
    });

    if (!response.ok) {
        throw new Error(`XTTS error: ${response.status}`);
    }

    const data = await response.json();

    // Poll for completion if not using Prefer: wait
    if (data.status === 'starting' || data.status === 'processing') {
        return await waitForReplicatePrediction(data.id, apiKey);
    }

    return data.output;
}

/**
 * ElevenLabs TTS with optional voice clone
 */
async function generateElevenLabsTTS(
    text: string,
    voiceCloneId: string | undefined,
    apiKey: string
): Promise<string> {
    // Default voice or user's cloned voice
    const voiceId = voiceCloneId || 'EXAVITQu4vr4xnSDxMaL'; // Default: Sarah

    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: 'POST',
        headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            text: text.substring(0, 5000),
            model_id: 'eleven_multilingual_v2',
            voice_settings: {
                stability: 0.5,
                similarity_boost: 0.8
            }
        })
    });

    if (!response.ok) {
        throw new Error(`ElevenLabs error: ${response.status}`);
    }

    // ElevenLabs returns audio directly - need to upload somewhere
    const audioBuffer = await response.arrayBuffer();
    // For now, return as base64 data URL (in production, upload to storage)
    const base64 = Buffer.from(audioBuffer).toString('base64');
    return `data:audio/mpeg;base64,${base64}`;
}

/**
 * Generate video with LivePortrait
 */
export async function generateLivePortraitVideo(
    imageUrl: string,
    audioUrl: string,
    apiKey: string
): Promise<string> {
    console.log('[LivePortrait] Starting generation...');

    const response = await fetch('https://api.replicate.com/v1/predictions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            model: 'fofr/live-portrait',
            input: {
                face_image: imageUrl,
                driving_audio: audioUrl,
                output_format: 'mp4'
            }
        })
    });

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`LivePortrait API error: ${response.status} - ${err}`);
    }

    const data = await response.json();
    return await waitForReplicatePrediction(data.id, apiKey);
}

/**
 * Generate video with SadTalker (legacy)
 */
export async function generateSadTalkerVideo(
    imageUrl: string,
    audioUrl: string,
    apiKey: string
): Promise<string> {
    console.log('[SadTalker] Starting generation...');

    const response = await fetch('https://api.replicate.com/v1/predictions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            version: VIDEO_MODELS.sadtalker.version,
            input: {
                source_image: imageUrl,
                driven_audio: audioUrl,
                preprocess: 'crop',
                still_mode: false,
                use_enhancer: true,
                result_format: 'mp4'
            }
        })
    });

    if (!response.ok) {
        throw new Error(`SadTalker API error: ${response.status}`);
    }

    const data = await response.json();
    return await waitForReplicatePrediction(data.id, apiKey);
}

/**
 * Wait for Replicate prediction to complete
 */
async function waitForReplicatePrediction(predictionId: string, apiKey: string): Promise<string> {
    let attempts = 0;
    const maxAttempts = 120;

    while (attempts < maxAttempts) {
        await new Promise(r => setTimeout(r, 2000));
        attempts++;

        const response = await fetch(`https://api.replicate.com/v1/predictions/${predictionId}`, {
            headers: { 'Authorization': `Bearer ${apiKey}` }
        });

        const data = await response.json();

        if (data.status === 'succeeded') {
            return data.output;
        } else if (data.status === 'failed' || data.status === 'canceled') {
            throw new Error(`Prediction failed: ${JSON.stringify(data.error)}`);
        }
    }

    throw new Error('Prediction timeout');
}

/**
 * Main video generation function - selects model based on config
 */
export async function generateTalkingHeadVideo(
    options: VideoGenerationOptions,
    apiKeys: { replicate?: string; elevenlabs?: string; hedra?: string; google?: string },
    progressCallback?: (progress: number, stage: string) => Promise<void>
): Promise<VideoGenerationResult> {
    const { faceImageUrl, script, videoModelId, ttsModelId, voiceCloneId } = options;

    // Get model configs
    const videoModel = VIDEO_MODELS[videoModelId as keyof typeof VIDEO_MODELS] || VIDEO_MODELS.liveportrait;
    const ttsModel = TTS_MODELS[ttsModelId as keyof typeof TTS_MODELS] || TTS_MODELS.xtts;

    let audioUrl = options.audioUrl;

    // Step 1: Generate TTS if needed
    if (!audioUrl && script && videoModel.requiresExternalTTS) {
        await progressCallback?.(15, 'Generating voice...');
        audioUrl = await generateTTS(script, ttsModel, voiceCloneId, apiKeys);
    }

    if (!audioUrl) {
        throw new Error('No audio available for video generation');
    }

    await progressCallback?.(40, `Generating video with ${videoModel.name}...`);

    // Step 2: Generate video based on selected model
    let videoUrl: string;

    switch (videoModel.id) {
        case 'liveportrait':
            if (!apiKeys.replicate) throw new Error('Replicate API key required');
            videoUrl = await generateLivePortraitVideo(faceImageUrl, audioUrl, apiKeys.replicate);
            break;

        case 'sadtalker':
            if (!apiKeys.replicate) throw new Error('Replicate API key required');
            videoUrl = await generateSadTalkerVideo(faceImageUrl, audioUrl, apiKeys.replicate);
            break;

        case 'hedra':
            // TODO: Implement Hedra
            throw new Error('Hedra integration coming soon');

        case 'veo3':
            // TODO: Implement Veo 3.1
            throw new Error('Veo 3.1 integration coming soon');

        default:
            if (!apiKeys.replicate) throw new Error('Replicate API key required');
            videoUrl = await generateLivePortraitVideo(faceImageUrl, audioUrl, apiKeys.replicate);
    }

    await progressCallback?.(90, 'Video generated!');

    return {
        videoUrl,
        audioUrl,
        model: videoModel.id
    };
}
