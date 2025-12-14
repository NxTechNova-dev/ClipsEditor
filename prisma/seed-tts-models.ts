import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    console.log("🎙️ Seeding Top TTS Models (OpenAI, Google, Azure)...");

    // 1. OpenAI TTS
    await upsertProviderWithModels("openai", "OpenAI", [
        { id: "tts-1", name: "OpenAI TTS (Standard)", costMultipler: 1, category: "VOICE", isActive: true },
        { id: "tts-1-hd", name: "OpenAI TTS (HD)", costMultipler: 2, category: "VOICE", isActive: true },
    ]);

    // 2. Google TTS (Adding to existing Google provider)
    // Note: These IDs are examples of Google Cloud TTS voice names. 
    // Actual integration would need to map these to the Google Cloud TTS API params.
    await upsertProviderWithModels("google", "Google", [
        { id: "en-US-Journey-F", name: "Google Journey (F)", costMultipler: 1, category: "VOICE", isActive: true },
        { id: "en-US-Studio-O", name: "Google Studio (O)", costMultipler: 1, category: "VOICE", isActive: true },
        { id: "en-US-Neural2-C", name: "Google Neural2 (C)", costMultipler: 1, category: "VOICE", isActive: true },
    ]);

    // 3. Azure TTS
    await upsertProviderWithModels("azure", "Microsoft Azure", [
        { id: "en-US-JennyNeural", name: "Azure Jenny (Neural)", costMultipler: 1, category: "VOICE", isActive: true },
        { id: "en-US-GuyNeural", name: "Azure Guy (Neural)", costMultipler: 1, category: "VOICE", isActive: true },
        { id: "en-US-DavisNeural", name: "Azure Davis (Neural)", costMultipler: 1, category: "VOICE", isActive: true },
    ]);

    console.log("✅ TTS Models seeded successfully!");
}

async function upsertProviderWithModels(slug: string, name: string, modelsToAdd: any[]) {
    const existing = await prisma.aiProvider.findUnique({ where: { slug } });

    let mergedModels = modelsToAdd;

    if (existing) {
        console.log(`Updating existing provider: ${name} (${slug})...`);
        const existingModels = (existing.models as any[]) || [];
        // Filter out conflicting IDs from existing to overwrite them with new configs
        const others = existingModels.filter((m: any) => !modelsToAdd.some(newM => newM.id === m.id));
        mergedModels = [...others, ...modelsToAdd];
    } else {
        console.log(`Creating new provider: ${name} (${slug})...`);
    }

    await prisma.aiProvider.upsert({
        where: { slug },
        update: {
            models: mergedModels,
            // Don't overwrite name/apiKey if exists, just models
        },
        create: {
            name,
            slug,
            apiKey: "", // Start empty, user needs to add in Admin UI or .env
            isActive: true,
            description: `${name} Models`,
            models: mergedModels,
        },
    });
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
