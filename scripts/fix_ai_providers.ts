
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Starting AI Provider refresh...');

    // 1. OpenRouter (Text Generation)
    console.log('Configuring OpenRouter...');
    await prisma.aiProvider.upsert({
        where: { slug: 'openrouter' },
        update: {
            name: 'OpenRouter (LLM)',
            models: [
                { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash (Free)', category: 'TEXT', isActive: true },
                { id: 'google/gemini-flash-1.5', name: 'Gemini Pro 1.5', category: 'TEXT', isActive: true },
                { id: 'openai/gpt-4o', name: 'GPT-4o', category: 'TEXT', isActive: true },
                { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet', category: 'TEXT', isActive: true },
                { id: 'deepseek/deepseek-chat', name: 'DeepSeek V3', category: 'TEXT', isActive: true },
            ],
            isActive: true,
            description: "Aggregator for various LLMs"
        },
        create: {
            name: 'OpenRouter (LLM)',
            slug: 'openrouter',
            apiKey: process.env.OPENROUTER_API_KEY || 'sk-or-placeholder',
            models: [
                { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash (Free)', category: 'TEXT', isActive: true },
                { id: 'google/gemini-flash-1.5', name: 'Gemini Pro 1.5', category: 'TEXT', isActive: true },
                { id: 'openai/gpt-4o', name: 'GPT-4o', category: 'TEXT', isActive: true },
                { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet', category: 'TEXT', isActive: true },
                { id: 'deepseek/deepseek-chat', name: 'DeepSeek V3', category: 'TEXT', isActive: true },
            ],
            isActive: true,
            description: "Aggregator for various LLMs"
        }
    });

    // 2. Fal.ai (Transcription & Image/Video)
    console.log('Configuring Fal.ai...');
    await prisma.aiProvider.upsert({
        where: { slug: 'fal-ai' },
        update: {
            name: 'Fal.ai (Serverless)',
            models: [
                { id: 'fal-ai/fast-whisper', name: 'Fast Whisper (v3)', category: 'TRANSCRIPTION', isActive: true },
                { id: 'fal-ai/flux/schnell', name: 'Flux Schnell', category: 'IMAGE', isActive: true },
                { id: 'fal-ai/flux/dev', name: 'Flux Dev', category: 'IMAGE', isActive: true },
                { id: 'fal-ai/kling-video/v1/standard/text-to-video', name: 'Kling Video', category: 'VIDEO', isActive: true },
                { id: 'fal-ai/luma-dream-machine', name: 'Luma Dream Machine', category: 'VIDEO', isActive: true },
            ],
            isActive: true,
            description: "Fast inference for Whisper and Media generation"
        },
        create: {
            name: 'Fal.ai (Serverless)',
            slug: 'fal-ai',
            apiKey: process.env.FAL_KEY || 'fal-placeholder',
            models: [
                { id: 'fal-ai/fast-whisper', name: 'Fast Whisper (v3)', category: 'TRANSCRIPTION', isActive: true },
                { id: 'fal-ai/flux/schnell', name: 'Flux Schnell', category: 'IMAGE', isActive: true },
                { id: 'fal-ai/flux/dev', name: 'Flux Dev', category: 'IMAGE', isActive: true },
                { id: 'fal-ai/kling-video/v1/standard/text-to-video', name: 'Kling Video', category: 'VIDEO', isActive: true },
                { id: 'fal-ai/luma-dream-machine', name: 'Luma Dream Machine', category: 'VIDEO', isActive: true },
            ],
            isActive: true,
            description: "Fast inference for Whisper and Media generation"
        }
    });

    // 3. Replicate (Transcription - High Precision)
    console.log('Configuring Replicate...');
    await prisma.aiProvider.upsert({
        where: { slug: 'replicate' },
        update: {
            name: 'Replicate',
            models: [
                { id: 'victor-upmeet/whisperx-a40-large', name: 'WhisperX A40 (High Precision)', category: 'TRANSCRIPTION', isActive: true },
                { id: 'vaibhavs10/fast-sdxl-stable-diffusion-xl', name: 'SDXL Lightning', category: 'IMAGE', isActive: true },
            ],
            isActive: true,
            description: "Platform for running AI models"
        },
        create: {
            name: 'Replicate',
            slug: 'replicate',
            apiKey: process.env.REPLICATE_API_TOKEN || 'r8-placeholder',
            models: [
                { id: 'victor-upmeet/whisperx-a40-large', name: 'WhisperX A40 (High Precision)', category: 'TRANSCRIPTION', isActive: true },
                { id: 'vaibhavs10/fast-sdxl-stable-diffusion-xl', name: 'SDXL Lightning', category: 'IMAGE', isActive: true },
            ],
            isActive: true,
            description: "Platform for running AI models"
        }
    });

    console.log('✅ AI Providers seeded successfully!');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
