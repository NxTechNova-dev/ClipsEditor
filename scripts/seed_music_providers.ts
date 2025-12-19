
import { PrismaClient, MusicProviderType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Seeding Spotify...');

    await prisma.musicProvider.upsert({
        where: { slug: 'spotify' },
        update: {
            name: 'Spotify',
            type: MusicProviderType.STOCK_LIBRARY,
            clientId: '61b81c077d7e4650be70af85d7221819',
            clientSecret: '3256b4e168874177bfe1ccd9f7f445bf',
            isActive: true,
        },
        create: {
            name: 'Spotify',
            slug: 'spotify',
            type: MusicProviderType.STOCK_LIBRARY,
            clientId: '61b81c077d7e4650be70af85d7221819',
            clientSecret: '3256b4e168874177bfe1ccd9f7f445bf',
            isActive: true,
        },
    });

    console.log('Seeding Replicate MusicGen...');

    // Ensure Replicate Music Gen is there too?
    // Usually Replicate is in AiProvider, but user asked for "Replicate model for ai generated".
    // If we treat it as MusicProviderType.AI_GENERATION
    await prisma.musicProvider.upsert({
        where: { slug: 'replicate-musicgen' },
        update: {
            name: 'Replicate MusicGen',
            type: MusicProviderType.AI_GENERATION,
            // API Key usually shared or ENV. Leave blank if using env or AiProvider
            isActive: true,
        },
        create: {
            name: 'Replicate MusicGen',
            slug: 'replicate-musicgen',
            type: MusicProviderType.AI_GENERATION,
            isActive: true,
        },
    });

    console.log('Done.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
