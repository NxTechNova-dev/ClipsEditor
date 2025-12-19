/**
 * Query a specific video job by ID from the database
 * Usage: npx ts-node scripts/query-job.ts <jobId>
 */

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const jobId = process.argv[2] || 'cmjchmxqe0001rip382b3gyf15';

    console.log('='.repeat(60));
    console.log('QUERYING JOB:', jobId);
    console.log('='.repeat(60));

    const video = await prisma.video.findUnique({
        where: { id: jobId },
        include: { clips: true }
    });

    if (!video) {
        console.log('❌ Video not found');
        process.exit(1);
    }

    console.log('\n📹 VIDEO RECORD:');
    console.log('  Status:', video.status);
    console.log('  Title:', video.title);
    console.log('  Duration:', video.duration, 'seconds');
    console.log('  Created:', video.uploadedAt);
    console.log('  Error:', video.error || 'None');

    console.log('\n📂 PIPELINE ARTIFACTS:');
    console.log('  Original URL:', video.originalUrl || '(empty)');
    console.log('  Upload Path:', video.uploadPath || '(empty)');
    console.log('  Audio URL:', video.audioUrl || '(empty)');
    console.log('  Transcript URL:', video.wordTimestampUrl || '(empty)');
    console.log('  Clips Plan URL:', video.clipsPlanUrl || '(empty)');
    console.log('  External Job ID:', video.externalJobId || '(empty)');

    console.log('\n🎬 CLIPS:', video.clips.length);
    if (video.clips.length > 0) {
        video.clips.forEach((clip, i) => {
            console.log(`\n  Clip ${i + 1}:`);
            console.log('    Title:', clip.title);
            console.log('    Time:', clip.startTime, '-', clip.endTime);
            console.log('    URL:', clip.url);
            console.log('    Filename:', clip.filename);
        });
    } else {
        console.log('  No clips generated yet');
    }

    console.log('\n' + '='.repeat(60));
    await prisma.$disconnect();
}

main().catch(e => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
});
