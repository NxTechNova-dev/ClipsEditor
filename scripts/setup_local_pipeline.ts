import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log("🔌 Setting up Local Pipeline (OpenRouter + Fal.ai)...");

    // 1. Register Fal.ai Provider
    await prisma.aiProvider.upsert({
        where: { id: 'FAL_AI' },
        update: {
            slug: 'fal-ai',
            name: 'Fal.ai (Serverless)',
            description: 'Fastest inference for diffusion and audio models.',
            baseUrl: 'https://queue.fal.run',
            apiKey: process.env.FAL_KEY || '',
            isActive: true,
            models: [
                { id: 'fal-ai/flux/schnell', name: 'Flux Schnell (Speed)' },
                { id: 'fal-ai/fast-sdxl', name: 'SDXL Lightning' },
                { id: 'fal-ai/fast-whisper', name: 'Whisper V3' },
                { id: 'fal-ai/metavoice-1b', name: 'MetaVoice 1B (TTS)' } // Added just in case
            ] as any
        },
        create: {
            id: 'FAL_AI',
            slug: 'fal-ai',
            name: 'Fal.ai (Serverless)',
            description: 'Fastest inference for diffusion and audio models.',
            baseUrl: 'https://queue.fal.run',
            apiKey: process.env.FAL_KEY || '',
            isActive: true,
            models: [
                { id: 'fal-ai/flux/schnell', name: 'Flux Schnell (Speed)' },
                { id: 'fal-ai/fast-sdxl', name: 'SDXL Lightning' },
                { id: 'fal-ai/fast-whisper', name: 'Whisper V3' },
                { id: 'fal-ai/metavoice-1b', name: 'MetaVoice 1B (TTS)' }
            ] as any
        }
    });

    // 2. Register OpenRouter Provider
    await prisma.aiProvider.upsert({
        where: { id: 'OPENROUTER' },
        update: {
            slug: 'openrouter',
            name: 'OpenRouter (LLM)',
            description: 'Unified interface for LLMs.',
            baseUrl: 'https://openrouter.ai/api/v1',
            apiKey: process.env.OPENROUTER_API_KEY || '',
            isActive: true,
            models: [
                { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash (Free)' },
                { id: 'google/gemini-pro-1.5', name: 'Gemini Pro 1.5' },
                { id: 'openai/gpt-4o', name: 'GPT-4o' },
                { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet' }
            ] as any
        },
        create: {
            id: 'OPENROUTER',
            slug: 'openrouter',
            name: 'OpenRouter (LLM)',
            description: 'Unified interface for LLMs.',
            baseUrl: 'https://openrouter.ai/api/v1',
            apiKey: process.env.OPENROUTER_API_KEY || '',
            isActive: true,
            models: [
                { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash (Free)' },
                { id: 'google/gemini-pro-1.5', name: 'Gemini Pro 1.5' },
                { id: 'openai/gpt-4o', name: 'GPT-4o' },
                { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet' }
            ] as any
        }
    });
    console.log("✅ Providers Registered: Fal.ai, OpenRouter");

    // 3. Configure Faceless Video Pipeline
    const facelessConfig = {
        steps: [
            {
                id: 'script_generation',
                name: 'Script Generation',
                description: 'Generate viral script from topic/prompt',
                source: 'EXTERNAL_API',
                config: { providerId: 'OPENROUTER', modelId: 'google/gemini-2.0-flash-exp:free' } // Use OpenRouter Free Tier Default
            },
            {
                id: 'voiceover_generation',
                name: 'Voiceover (TTS)',
                description: 'Generate audio from script',
                source: 'EXTERNAL_API',
                config: { providerId: 'ELEVENLABS', modelId: 'default' } // ElevenLabs best for voice
            },
            {
                id: 'visual_generation',
                name: 'Visual Assets',
                description: 'Generate or Retrieve relevant visuals',
                source: 'EXTERNAL_API',
                config: { providerId: 'FAL_AI', modelId: 'fal-ai/flux/schnell' } // Use Fal for Images
            },
            {
                id: 'rendering',
                name: 'Video Rendering',
                description: 'Stitch audio and visuals into final video',
                source: 'BUILT_IN',
                config: {}
            }
        ]
    };

    // 4. Configure Clipping Pipeline (Long to Short)
    const clippingConfig = {
        steps: [
            {
                id: 'audio_extraction',
                name: 'Audio Extraction',
                description: 'Separate audio track from video file',
                source: 'BUILT_IN',
                config: {}
            },
            {
                id: 'transcription',
                name: 'Transcription (STT)',
                description: 'Convert audio to text with timestamps',
                source: 'EXTERNAL_API',
                config: { providerId: 'FAL_AI', modelId: 'fal-ai/fast-whisper' } // Use Fal for STT
            },
            {
                id: 'clip_selection',
                name: 'Clip Selection (LLM)',
                description: 'Analyze transcript for viral moments',
                source: 'EXTERNAL_API',
                config: { providerId: 'OPENROUTER', modelId: 'google/gemini-2.0-flash-exp:free' } // Use OpenRouter Logic
            }
        ]
    };

    await prisma.featurePipeline.upsert({
        where: { featureKey: 'FACELESS_VIDEO' },
        update: { type: 'HYBRID', config: facelessConfig as any },
        create: { featureKey: 'FACELESS_VIDEO', type: 'HYBRID', config: facelessConfig as any }
    });

    await prisma.featurePipeline.upsert({
        where: { featureKey: 'LONG_TO_SHORT' },
        update: { type: 'HYBRID', config: clippingConfig as any },
        create: { featureKey: 'LONG_TO_SHORT', type: 'HYBRID', config: clippingConfig as any }
    });

    console.log("✅ Pipelines Configured: FACELESS_VIDEO & LONG_TO_SHORT updated.");
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
