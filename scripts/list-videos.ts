/**
 * List all videos in the database
 * Usage: npx ts-node scripts/list-videos.ts
 */

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('='.repeat(60));
    console.log('ALL VIDEOS IN DATABASE');
    console.log('='.repeat(60));

    const videos = await prisma.video.findMany({
        include: { clips: true },
        orderBy: { uploadedAt: 'desc' },
        take: 20
    });

    console.log(`\nTotal: ${videos.length} videos\n`);

    videos.forEach((video, i) => {
        console.log(`${i + 1}. ID: ${video.id}`);
        console.log(`   Title: ${video.title}`);
        console.log(`   Status: ${video.status}`);
        console.log(`   Clips: ${video.clips.length}`);
        console.log(`   Created: ${video.uploadedAt}`);
        console.log('');
    });

    await prisma.$disconnect();
}

main().catch(e => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
});
