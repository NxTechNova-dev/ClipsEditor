
import { prisma } from '../lib/prisma';

async function checkConfig() {
    console.log("Checking AI Providers...");
    const providers = await prisma.aiProvider.findMany();

    const replicate = providers.find(p => p.slug.toLowerCase().includes('replicate'));

    if (!replicate) {
        console.log("❌ Replicate Provider NOT FOUND.");
    } else {
        console.log("✅ Replicate Provider Found:", replicate.name);
        console.log("   - Slug:", replicate.slug);
        console.log("   - API Key Configured:", replicate.apiKey ? (replicate.apiKey.startsWith('r8_') ? 'Yes (Valid Prefix)' : 'Yes (Unknown Prefix)') : 'No');

        const models = replicate.models ? (Array.isArray(replicate.models) ? replicate.models : JSON.parse(JSON.stringify(replicate.models))) : [];
        const whisperX = models.find((m: any) => m.id.includes('whisperx') || m.name.toLowerCase().includes('whisperx'));

        if (whisperX) {
            console.log("✅ WhisperX Model Found:");
            console.log("   - ID:", whisperX.id);
            console.log("   - Name:", whisperX.name);
        } else {
            console.log("❌ WhisperX Model NOT FOUND in Replicate provider.");
        }
    }

    console.log("\nChecking Pipelines...");
    const pipeline = await prisma.featurePipeline.findUnique({
        where: { featureKey: 'LONG_TO_SHORT' }
    });

    if (!pipeline) {
        console.log("❌ LONG_TO_SHORT Pipeline NOT FOUND.");
    } else {
        console.log("✅ LONG_TO_SHORT Pipeline Found");
        const config = pipeline.config as any;
        const transcriptionStep = config.steps.find((s: any) => s.id === 'transcription');

        if (transcriptionStep) {
            console.log("   Transcription Step Config:");
            console.log("   - Source:", transcriptionStep.source);
            console.log("   - Provider:", transcriptionStep.config?.providerId);
            console.log("   - Model:", transcriptionStep.config?.modelId);

            if (transcriptionStep.config?.modelId?.includes('whisperx')) {
                console.log("✅ Pipeline is configured to use WhisperX.");
            } else {
                console.log("⚠️ Pipeline is NOT configured to use WhisperX (Current: " + transcriptionStep.config?.modelId + ")");
            }
        }
    }
}

checkConfig()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
