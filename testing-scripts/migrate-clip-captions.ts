import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function migrateClipCaptions() {
    console.log('\n🔧 MIGRATING EXISTING CLIPS - Adding Caption URLs\n');

    try {
        // Find all clips that don't have caption URLs
        const clips = await prisma.clip.findMany({
            where: {
                OR: [
                    { wordTimestampUrl: null },
                    { hasWordTimestamps: false }
                ]
            },
            include: {
                video: {
                    select: {
                        id: true,
                        wordTimestampUrl: true,
                        hasWordTimestamps: true,
                        subtitleUrl: true
                    }
                }
            }
        });

        console.log(`Found ${clips.length} clips needing caption URLs`);

        let updatedCount = 0;
        let skippedCount = 0;

        for (const clip of clips) {
            // Skip if parent video also doesn't have captions
            if (!clip.video.wordTimestampUrl && !clip.video.subtitleUrl) {
                console.log(`⏭️  Skipping clip ${clip.id} - parent video has no captions`);
                skippedCount++;
                continue;
            }

            // Update clip with parent video's caption URLs
            await prisma.clip.update({
                where: { id: clip.id },
                data: {
                    wordTimestampUrl: clip.video.wordTimestampUrl,
                    hasWordTimestamps: clip.video.hasWordTimestamps || false,
                    subtitleUrl: clip.video.subtitleUrl || clip.video.wordTimestampUrl
                }
            });

            console.log(`✅ Updated clip ${clip.id} with caption URL from video ${clip.video.id}`);
            updatedCount++;
        }

        console.log(`\n✅ MIGRATION COMPLETE!`);
        console.log(`   Updated: ${updatedCount} clips`);
        console.log(`   Skipped: ${skippedCount} clips (no captions in parent video)`);

    } catch (error: any) {
        console.error('\n❌ MIGRATION FAILED:', error.message);
        console.error(error.stack);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

migrateClipCaptions();
