/**
 * Comprehensive Pipeline Configuration Script
 * Configures all features using Replicate models
 * 
 * Run: npx ts-node scripts/configure_all_pipelines.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function configureAllPipelines() {
    console.log("🔧 Configuring All Feature Pipelines with Replicate...\n");

    // ========================================
    // 1. Ensure Replicate Provider is configured
    // ========================================
    const replicate = await prisma.aiProvider.upsert({
        where: { slug: 'replicate' },
        update: {
            models: [
                // Transcription
                {
                    id: "victor-upmeet/whisperx-a40-large:1395a1d7aa48a01094887250475f384d4bae08fd0616f9c405bb81d4174597ea",
                    name: "WhisperX (Pro)",
                    category: "AUDIO_TRANSCRIPTION"
                },
                // TTS / Voice
                {
                    id: "lucataco/xtts-v2:684bc3855b37866c0c65add2ff39c78f3dea3f4ff103a436465326e0f438d55e",
                    name: "XTTS-v2 (Coqui)",
                    category: "TEXT_TO_SPEECH"
                },
                {
                    id: "afiaka87/tortoise-tts:e9658de4b325863c4fcdc12d94bb7c9b54c6f65ac98a8ef6bfdd1f1ef36141f8",
                    name: "Tortoise TTS",
                    category: "TEXT_TO_SPEECH"
                },
                // Music Generation
                {
                    id: "meta/musicgen:671ac645ce5e552cc63a54a2bbff63fcf798043055d2dac5fc9e36a837eedcfb",
                    name: "MusicGen (Meta)",
                    category: "MUSIC_GENERATION"
                },
                // Audio Enhancement
                {
                    id: "cjwbw/demucs:25a173108cff36ef9f80f854c162d01df9e6528be175794b81f7c30c5b91b67b",
                    name: "Demucs (Audio Separation)",
                    category: "AUDIO_ENHANCEMENT"
                },
                {
                    id: "alexgfenko/resemble_enhance:0c97f3e8e99b6b9fc23d7a9c4f04e7a1e8f45a9f8b34d12e6f9c0d7a1b2c0d1e",
                    name: "Resemble Enhance",
                    category: "AUDIO_ENHANCEMENT"
                },
                // Image Generation (for Faceless)
                {
                    id: "stability-ai/sdxl:7762fd07cf82c948538e41f63f77d685e02b063e37e496e96eefd46c929f9bdc",
                    name: "SDXL",
                    category: "IMAGE_GENERATION"
                },
                {
                    id: "black-forest-labs/flux-schnell:f2ab8a5bfe79f02f0789d8c242684c4b4ccc3ba4be56d0a4d3ef2cd1cae2dca6",
                    name: "FLUX Schnell",
                    category: "IMAGE_GENERATION"
                },
                // LLM for Script/Clip Selection
                {
                    id: "meta/llama-2-70b-chat:02e509c789964a7ea8736978a43525956ef40397be9033abf9fd2badfe68c9e3",
                    name: "Llama 2 70B Chat",
                    category: "TEXT_GENERATION"
                }
            ]
        },
        create: {
            name: "Replicate",
            slug: "replicate",
            description: "High-performance AI inference platform",
            apiKey: process.env.REPLICATE_API_TOKEN || "",
            isActive: true,
            models: []
        }
    });

    console.log("✅ Replicate Provider Updated:", replicate.id);

    // ========================================
    // 2. Configure LONG_TO_SHORT Pipeline
    // ========================================
    const longToShortConfig = {
        steps: [
            {
                id: 'audio_extraction',
                name: 'Audio Extraction',
                description: 'Separate audio track from video',
                source: 'BUILT_IN',
                config: {}
            },
            {
                id: 'transcription',
                name: 'Transcription (STT)',
                description: 'Convert audio to text with word timestamps',
                source: 'EXTERNAL_API',
                config: {
                    providerId: replicate.id,
                    modelId: "victor-upmeet/whisperx-a40-large:1395a1d7aa48a01094887250475f384d4bae08fd0616f9c405bb81d4174597ea"
                }
            },
            {
                id: 'clip_selection',
                name: 'Clip Selection (LLM)',
                description: 'Analyze transcript for viral moments',
                source: 'EXTERNAL_API',
                config: {
                    providerId: replicate.id,
                    modelId: "meta/llama-2-70b-chat:02e509c789964a7ea8736978a43525956ef40397be9033abf9fd2badfe68c9e3"
                }
            }
        ]
    };

    await prisma.featurePipeline.upsert({
        where: { featureKey: 'LONG_TO_SHORT' },
        update: { type: 'HYBRID', config: longToShortConfig as any },
        create: { featureKey: 'LONG_TO_SHORT', type: 'HYBRID', config: longToShortConfig as any }
    });
    console.log("✅ Pipeline: LONG_TO_SHORT configured");

    // ========================================
    // 3. Configure FACELESS_VIDEO Pipeline
    // ========================================
    const facelessConfig = {
        steps: [
            {
                id: 'script_generation',
                name: 'Script Generation',
                description: 'Generate viral script from topic',
                source: 'EXTERNAL_API',
                config: {
                    providerId: replicate.id,
                    modelId: "meta/llama-2-70b-chat:02e509c789964a7ea8736978a43525956ef40397be9033abf9fd2badfe68c9e3"
                }
            },
            {
                id: 'voiceover_generation',
                name: 'Voiceover (TTS)',
                description: 'Generate audio from script',
                source: 'EXTERNAL_API',
                config: {
                    providerId: replicate.id,
                    modelId: "lucataco/xtts-v2:684bc3855b37866c0c65add2ff39c78f3dea3f4ff103a436465326e0f438d55e"
                }
            },
            {
                id: 'visual_generation',
                name: 'Visual Assets',
                description: 'Generate relevant visuals',
                source: 'EXTERNAL_API',
                config: {
                    providerId: replicate.id,
                    modelId: "black-forest-labs/flux-schnell:f2ab8a5bfe79f02f0789d8c242684c4b4ccc3ba4be56d0a4d3ef2cd1cae2dca6"
                }
            },
            {
                id: 'rendering',
                name: 'Video Rendering',
                description: 'Stitch audio and visuals',
                source: 'BUILT_IN',
                config: {}
            }
        ]
    };

    await prisma.featurePipeline.upsert({
        where: { featureKey: 'FACELESS_VIDEO' },
        update: { type: 'HYBRID', config: facelessConfig as any },
        create: { featureKey: 'FACELESS_VIDEO', type: 'HYBRID', config: facelessConfig as any }
    });
    console.log("✅ Pipeline: FACELESS_VIDEO configured");

    // ========================================
    // 4. Configure MUSIC_GENERATION Pipeline
    // ========================================
    const musicConfig = {
        steps: [
            {
                id: 'music_generation',
                name: 'AI Music Generation',
                description: 'Generate background music from prompt',
                source: 'EXTERNAL_API',
                config: {
                    providerId: replicate.id,
                    modelId: "meta/musicgen:671ac645ce5e552cc63a54a2bbff63fcf798043055d2dac5fc9e36a837eedcfb"
                }
            }
        ]
    };

    await prisma.featurePipeline.upsert({
        where: { featureKey: 'MUSIC_GENERATION' },
        update: { type: 'EXTERNAL_API', config: musicConfig as any },
        create: { featureKey: 'MUSIC_GENERATION', type: 'EXTERNAL_API', config: musicConfig as any }
    });
    console.log("✅ Pipeline: MUSIC_GENERATION configured");

    // ========================================
    // 5. Configure AUDIO_ENHANCEMENT Pipeline
    // ========================================
    const audioEnhanceConfig = {
        steps: [
            {
                id: 'noise_reduction',
                name: 'Noise Reduction',
                description: 'Remove background noise and enhance vocals',
                source: 'EXTERNAL_API',
                config: {
                    providerId: replicate.id,
                    modelId: "cjwbw/demucs:25a173108cff36ef9f80f854c162d01df9e6528be175794b81f7c30c5b91b67b"
                }
            }
        ]
    };

    await prisma.featurePipeline.upsert({
        where: { featureKey: 'AUDIO_ENHANCEMENT' },
        update: { type: 'EXTERNAL_API', config: audioEnhanceConfig as any },
        create: { featureKey: 'AUDIO_ENHANCEMENT', type: 'EXTERNAL_API', config: audioEnhanceConfig as any }
    });
    console.log("✅ Pipeline: AUDIO_ENHANCEMENT configured");

    // ========================================
    // 6. Configure AI_TRAINING Pipeline (Face/Voice)
    // ========================================
    const aiTrainingConfig = {
        steps: [
            {
                id: 'face_training',
                name: 'Face ID Training',
                description: 'Train face model from photos',
                source: 'EXTERNAL_API',
                config: {
                    providerId: replicate.id,
                    modelId: "stability-ai/sdxl:7762fd07cf82c948538e41f63f77d685e02b063e37e496e96eefd46c929f9bdc"
                }
            },
            {
                id: 'voice_cloning',
                name: 'Voice Cloning',
                description: 'Clone voice from audio samples',
                source: 'EXTERNAL_API',
                config: {
                    providerId: replicate.id,
                    modelId: "lucataco/xtts-v2:684bc3855b37866c0c65add2ff39c78f3dea3f4ff103a436465326e0f438d55e"
                }
            }
        ]
    };

    await prisma.featurePipeline.upsert({
        where: { featureKey: 'AI_TRAINING' },
        update: { type: 'EXTERNAL_API', config: aiTrainingConfig as any },
        create: { featureKey: 'AI_TRAINING', type: 'EXTERNAL_API', config: aiTrainingConfig as any }
    });
    console.log("✅ Pipeline: AI_TRAINING configured");

    // ========================================
    // Summary
    // ========================================
    console.log("\n========================================");
    console.log("🎉 All Pipelines Configured Successfully!");
    console.log("========================================");
    console.log("Configured Features:");
    console.log("  - LONG_TO_SHORT (Transcription + Clip Selection)");
    console.log("  - FACELESS_VIDEO (Script + TTS + Visuals)");
    console.log("  - MUSIC_GENERATION (MusicGen)");
    console.log("  - AUDIO_ENHANCEMENT (Demucs Noise Reduction)");
    console.log("  - AI_TRAINING (Face + Voice Cloning)");
    console.log("========================================\n");
}

configureAllPipelines()
    .catch(e => console.error("❌ Error:", e))
    .finally(async () => await prisma.$disconnect());
