
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    console.log("Testing Add Model API Logic directly...");

    const providerId = "OPENROUTER";
    const modelId = "test-model-" + Date.now();
    const modelName = "Test Model";

    try {
        // simulate the logic in the route
        const provider = await prisma.aiProvider.findUnique({
            where: { id: providerId }
        });

        if (!provider) {
            console.error("Provider not found");
            return;
        }
        console.log("Found provider:", provider.name);

        let currentModels: any[] = Array.isArray(provider.models) ? provider.models as any[] : [];
        console.log("Current models count:", currentModels.length);

        const newModel = {
            id: modelId,
            name: modelName,
            contextWindow: 0,
            costMultipler: 1,
            category: 'TEXT',
            isActive: true,
            addedAt: new Date().toISOString()
        };

        const updatedModels = [...currentModels, newModel];

        // Try update
        await prisma.aiProvider.update({
            where: { id: providerId },
            data: { models: updatedModels }
        });
        console.log("Successfully updated models locally via Prisma.");

    } catch (e) {
        console.error("Error in logic:", e);
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
