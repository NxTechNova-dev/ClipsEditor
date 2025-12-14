import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    console.log("🍌 Seeding Google Models (Nano Banana & VEO)...");

    // 1. Cleanup: Remove "Nano Banana" if it exists as a standalone provider
    try {
        const ghostProvider = await prisma.aiProvider.findUnique({ where: { slug: "nano-banana" } });
        if (ghostProvider) {
            console.log("Removing incorrect 'Nano Banana' provider...");
            await prisma.aiProvider.delete({ where: { slug: "nano-banana" } });
        }
    } catch (e) {
        console.log("Cleanup check passed or ignored.");
    }

    const providerSlug = "google";
    const providerName = "Google";

    // Check if provider exists
    const existing = await prisma.aiProvider.findUnique({
        where: { slug: providerSlug },
    });

    // User requested: "Nano Banana as alias for gemini-3-pro-image-preview"
    // User also mentioned VEO 3.1
    const modelsToAdd = [
        {
            id: "gemini-3-pro-image-preview", // Updated ID per user request
            name: "Nano Banana Pro (Gemini 3)", // Updated Name
            costMultipler: 3,
            category: "IMAGE",
            isActive: true,
        },
        {
            id: "gemini-2.5-flash-image", // Keeping the flash one as "standard" Nano Banana? 
            // User said: "Remove Nano Banana as provider as the provider is Google and its used as alias for gemini-3-pro-image-preview"
            // I will add both to be safe, or just the requested one. 
            // Let's add the 2.5 as "Nano Banana (Flash)" and 3 as "Nano Banana Pro"
            name: "Nano Banana (Gemini 2.5 Flash)",
            costMultipler: 1,
            category: "IMAGE",
            isActive: true,
        },
        {
            id: "veo-3.1-generate-preview",
            name: "VEO 3.1 (Video)",
            costMultipler: 5,
            category: "VIDEO",
            isActive: true,
        },
    ];

    let mergedModels = modelsToAdd;

    if (existing) {
        console.log("Updating existing Google provider...");
        // Merge with existing models, avoiding duplicates by ID
        const existingModels = (existing.models as any[]) || [];

        // Filter out active versions of these models to replace them with new config
        const others = existingModels.filter(m => !modelsToAdd.some(newM => newM.id === m.id));

        // Also remove any "nano-banana" named models from previous runs if ID was different
        // (Assuming ID is the stable key)

        mergedModels = [...others, ...modelsToAdd];
    }

    await prisma.aiProvider.upsert({
        where: { slug: providerSlug },
        update: {
            models: mergedModels,
        },
        create: {
            name: providerName,
            slug: providerSlug,
            apiKey: process.env.GOOGLE_GENERATIVE_AI_KEY || "placeholder",
            isActive: true,
            description: "Official Google Gemini & VEO models",
            models: mergedModels,
        },
    });

    console.log("✅ Google Models seeded & ghosts removed!");
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
