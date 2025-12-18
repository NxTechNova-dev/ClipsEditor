
import { prisma } from '../lib/prisma';

async function seedReplicate() {
    console.log("🌱 Seeding Replicate Provider...");

    const apiKey = "r8_apA3BXkvpKrKGLe5DrlBFfnTqPMNBIV3FwzrY"; // User provided key

    // 1. Create/Update Provider
    const replicate = await prisma.aiProvider.upsert({
        where: { slug: 'replicate' },
        update: {
            apiKey: apiKey,
            models: [
                {
                    id: "victor-upmeet/whisperx-a40-large:1395a1d7aa48a01094887250475f384d4bae08fd0616f9c405bb81d4174597ea",
                    name: "WhisperX (Pro)",
                    costMultipler: 1.5,
                    category: "AUDIO_TRANSCRIPTION",
                    isActive: true
                }
            ]
        },
        create: {
            name: "Replicate",
            slug: "replicate",
            description: "High-performance AI inference.",
            apiKey: apiKey,
            isActive: true,
            models: [
                {
                    id: "victor-upmeet/whisperx-a40-large:1395a1d7aa48a01094887250475f384d4bae08fd0616f9c405bb81d4174597ea",
                    name: "WhisperX (Pro)",
                    costMultipler: 1.5,
                    category: "AUDIO_TRANSCRIPTION",
                    isActive: true
                }
            ]
        }
    });

    console.log("✅ Replicate Provider Configured:", replicate.id);

    // 2. Update Pipeline to use it
    console.log("🔗 Updating Pipeline Configuration...");
    const pipeline = await prisma.featurePipeline.findUnique({
        where: { featureKey: 'LONG_TO_SHORT' }
    });

    if (pipeline) {
        const config = pipeline.config as any;
        const steps = config.steps || [];

        // Find transcription step and update it
        const newSteps = steps.map((step: any) => {
            if (step.id === 'transcription') {
                return {
                    ...step,
                    source: 'EXTERNAL_API',
                    config: {
                        providerId: replicate.id, // Link to the new provider
                        modelId: "victor-upmeet/whisperx-a40-large:1395a1d7aa48a01094887250475f384d4bae08fd0616f9c405bb81d4174597ea"
                    }
                };
            }
            return step;
        });

        await prisma.featurePipeline.update({
            where: { featureKey: 'LONG_TO_SHORT' },
            data: {
                config: {
                    ...config,
                    steps: newSteps
                }
            }
        });
        console.log("✅ Pipeline 'LONG_TO_SHORT' updated to use WhisperX.");
    } else {
        console.log("❌ Pipeline LONG_TO_SHORT not found, could not link.");
    }
}

seedReplicate()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
