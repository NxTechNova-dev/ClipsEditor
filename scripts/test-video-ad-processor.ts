/**
 * Video Ad Processor Test Script
 * 
 * Run with: npx ts-node scripts/test-video-ad-processor.ts
 * 
 * Tests the Video Ad generation processor in isolation.
 * NOTE: This will use real API credits if run in live mode!
 */

import { prisma } from '../lib/prisma';

const DRY_RUN = true; // Set to false to actually call APIs

async function main() {
    console.log('\n========================================');
    console.log('  VIDEO AD PROCESSOR TEST');
    console.log('========================================\n');

    if (DRY_RUN) {
        console.log('🔒 DRY RUN MODE - No API calls will be made\n');
    } else {
        console.log('⚠️  LIVE MODE - This will use API credits!\n');
    }

    // 1. Check prerequisites
    console.log('Checking prerequisites...\n');

    // Check for Replicate token
    const provider = await prisma.aiProvider.findFirst({
        where: {
            OR: [
                { slug: 'replicate' },
                { slug: { contains: 'replicate' } }
            ]
        }
    });

    if (provider?.apiKey && provider.apiKey !== 'configured-in-env') {
        console.log('  ✅ Replicate API token found in database');
    } else if (process.env.REPLICATE_API_TOKEN) {
        console.log('  ✅ Replicate API token found in environment');
    } else {
        console.log('  ❌ No Replicate API token found!');
        process.exit(1);
    }

    // Check for user
    const user = await prisma.user.findFirst();
    if (!user) {
        console.log('  ❌ No user found');
        process.exit(1);
    }
    console.log(`  ✅ User: ${user.email || user.id}`);

    // Check for Face ID
    const facePersona = await prisma.aIPersona.findFirst({
        where: { userId: user.id, type: 'FACE', status: 'READY' }
    });

    if (facePersona) {
        console.log(`  ✅ Face ID found: ${facePersona.name || facePersona.id.substring(0, 8)}`);
    } else {
        console.log('  ⚠️  No Face ID found - talking head will skip');
    }

    // 2. Create test job
    console.log('\nCreating test job...\n');

    const testJob = await prisma.generatedVideo.create({
        data: {
            id: `video-ad-test-${Date.now()}`,
            userId: user.id,
            type: 'VIDEO_AD',
            status: 'DRAFT',
            title: 'Video Ad Processor Test',
            productInfo: {
                name: 'Super Widget',
                description: 'The ultimate widget for all your needs',
                benefits: ['Fast', 'Reliable', 'Affordable']
            },
            script: [
                { index: 0, type: 'hook', text: 'Stop scrolling if you want to save money!' },
                { index: 1, type: 'problem', text: 'Tired of expensive solutions that don\'t work?' },
                { index: 2, type: 'solution', text: 'Introducing Super Widget - the affordable solution!' },
                { index: 3, type: 'cta', text: 'Click the link to get 50% off today!' }
            ],
            faceId: facePersona?.id || null,
            adType: facePersona ? 'talking_head' : 'faceless',
            aspectRatio: '9:16',
            progress: 0,
            creditsUsed: 0
        }
    });

    console.log(`  ✅ Created job: ${testJob.id}`);
    console.log(`     Type: VIDEO_AD`);
    console.log(`     Ad Type: ${testJob.adType}`);
    console.log(`     Face: ${testJob.faceId || 'None (faceless mode)'}`);

    // 3. Simulate processor steps (dry run)
    if (DRY_RUN) {
        console.log('\n📝 DRY RUN - Simulating processor steps:\n');

        const steps = [
            { progress: 5, step: 'Initializing...' },
            { progress: 10, step: 'Configuration ready' },
            { progress: 15, step: 'Generating voice...' },
            { progress: 40, step: 'TTS complete' },
            { progress: 45, step: testJob.adType === 'talking_head' ? 'Generating talking head video...' : 'Generating product visuals...' },
            { progress: 85, step: 'Video generation complete' },
            { progress: 90, step: 'Saving video...' },
            { progress: 100, step: 'Complete!' }
        ];

        for (const s of steps) {
            await prisma.generatedVideo.update({
                where: { id: testJob.id },
                data: { progress: s.progress, currentStep: s.step }
            });
            console.log(`  [${s.progress.toString().padStart(3)}%] ${s.step}`);
            await new Promise(r => setTimeout(r, 200));
        }

        // Mark as completed
        await prisma.generatedVideo.update({
            where: { id: testJob.id },
            data: {
                status: 'COMPLETED',
                outputUrl: 'https://example.com/video-ad-test.mp4',
                completedAt: new Date(),
                creditsUsed: 10
            }
        });

        console.log('\n  ✅ Simulated job completed successfully');

    } else {
        // Live run
        console.log('\n🚀 LIVE RUN - Calling Video Ad processor...\n');

        try {
            const { processVideoAdJob } = await import('../lib/generation/processors/video-ad');

            await processVideoAdJob(testJob.id, {
                id: testJob.id,
                userId: testJob.userId,
                faceId: testJob.faceId,
                voiceId: null,
                adType: testJob.adType,
                productInfo: testJob.productInfo,
                script: testJob.script,
                visualStyle: testJob.visualStyle,
                logoUrl: testJob.logoUrl,
                productImageUrl: testJob.productImageUrl
            });

            console.log('  ✅ Live processing completed!');
        } catch (e: any) {
            console.log(`  ❌ Processing failed: ${e.message}`);

            await prisma.generatedVideo.update({
                where: { id: testJob.id },
                data: {
                    status: 'FAILED',
                    error: e.message
                }
            });
        }
    }

    // 4. Verify result
    console.log('\nVerifying result...\n');

    const result = await prisma.generatedVideo.findUnique({
        where: { id: testJob.id }
    });

    if (result) {
        console.log(`  Status: ${result.status}`);
        console.log(`  Progress: ${result.progress}%`);
        console.log(`  Step: ${result.currentStep}`);
        console.log(`  Credits: ${result.creditsUsed}`);
        if (result.outputUrl) {
            console.log(`  Output: ${result.outputUrl}`);
        }
        if (result.error) {
            console.log(`  Error: ${result.error}`);
        }
    }

    // 5. Cleanup
    console.log('\nCleaning up...\n');
    await prisma.generatedVideo.delete({ where: { id: testJob.id } });
    console.log('  ✅ Test job deleted');

    console.log('\n========================================');
    console.log('  TEST COMPLETE');
    console.log('========================================\n');

    await prisma.$disconnect();
}

main().catch(async (e) => {
    console.error('Test failed:', e);
    await prisma.$disconnect();
    process.exit(1);
});
