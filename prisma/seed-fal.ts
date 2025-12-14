import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Seeding Fal.ai provider...');

    const FalAi = await prisma.aiProvider.upsert({
        where: { slug: 'fal-ai' },
        update: {
            name: 'Fal.ai',
            baseUrl: 'https://queue.fal.run',
            description: 'Generative Media Platform',
            models: [
                {
                    id: "fal-ai/topaz/upscale/video",
                    name: "Topaz Video Upscale",
                    description: "Upscale video resolution using AI",
                    costPerMinute: 0.05 // Example pricing metadata
                }
            ]
        },
        create: {
            name: 'Fal.ai',
            slug: 'fal-ai',
            apiKey: process.env.FAL_KEY || '',
            baseUrl: 'https://queue.fal.run',
            description: 'Generative Media Platform',
            models: [
                {
                    id: "fal-ai/topaz/upscale/video",
                    name: "Topaz Video Upscale",
                    description: "Upscale video resolution using AI",
                    costPerMinute: 0.05
                }
            ],
            isActive: true,
        },
    });

    console.log('Fal.ai seeded:', FalAi);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
