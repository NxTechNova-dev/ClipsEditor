/**
 * UGC Processor Test Script
 * 
 * Run with: npx ts-node scripts/test-ugc-processor.ts
 * 
 * Tests the UGC Ad generation processor in isolation.
 * NOTE: This will use real API credits if run!
 */

import { prisma } from '../lib/prisma';

const DRY_RUN = true; // Set to false to actually call APIs

async function main() {
    console.log('\n========================================');
    console.log('  UGC PROCESSOR TEST');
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
        console.log('     Add it in Admin > AI Providers or set REPLICATE_API_TOKEN');
        process.exit(1);
    }

    // Check for a Face ID
    const user = await prisma.user.findFirst();
    if (!user) {
        console.log('  ❌ No user found');
        process.exit(1);
    }
    console.log(`  ✅ User: ${user.email || user.id}`);

    const facePersona = await prisma.aIPersona.findFirst({
        where: { userId: user.id, type: 'FACE', status: 'READY' }
    });

    if (facePersona) {
        const data = facePersona.data as any;
        console.log(`  ✅ Face ID found: ${facePersona.name || facePersona.id.substring(0, 8)}`);
        if (data?.mainImage) {
            console.log(`     Image: ${data.mainImage.substring(0, 50)}...`);
        }
    } else {
        console.log('  ⚠️  No Face ID found - UGC will fail without one');
    }

    // 2. Create test job
    console.log('\nCreating test job...\n');

    const testJob = await prisma.generatedVideo.create({
        data: {
            id: `ugc-test-${Date.now()}`,
            userId: user.id,
            type: 'UGC_AD',
            status: 'DRAFT',
            title: 'UGC Processor Test',
            productInfo: {
                name: 'Amazing Product',
                description: 'The best product ever',
                benefits: ['Saves time', 'Easy to use']
            },
            script: [
                { index: 0, type: 'hook', text: 'You need to see this!' },
                { index: 1, type: 'body', text: 'This amazing product changed my life.' },
                { index: 2, type: 'cta', text: 'Click the link to get yours!' }
            ],
            faceId: facePersona?.id || null,
            templateCode: 'review',
            aspectRatio: '9:16',
            progress: 0,
            creditsUsed: 0
        }
    });

    console.log(`  ✅ Created job: ${testJob.id}`);
    console.log(`     Type: ${testJob.type}`);
    console.log(`     Face: ${testJob.faceId || 'None'}`);

    // 3. Simulate processor steps (dry run)
    if (DRY_RUN) {
        console.log('\n📝 DRY RUN - Simulating processor steps:\n');

        const steps = [
            { progress: 5, step: 'Initializing...' },
            { progress: 10, step: 'Configuration ready' },
            { progress: 15, step: 'Generating voice...' },
            { progress: 40, step: 'TTS complete' },
            { progress: 45, step: 'Generating UGC video...' },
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
                outputUrl: 'https://example.com/test-video.mp4',
                completedAt: new Date(),
                creditsUsed: 8
            }
        });

        console.log('\n  ✅ Simulated job completed successfully');

    } else {
        // Live run - import and call processor
        console.log('\n🚀 LIVE RUN - Calling UGC processor...\n');

        try {
            const { processUGCJob } = await import('../lib/generation/processors/ugc');

            await processUGCJob(testJob.id, {
                id: testJob.id,
                userId: testJob.userId,
                faceId: testJob.faceId,
                voiceId: null,
                templateCode: testJob.templateCode,
                productInfo: testJob.productInfo,
                script: testJob.script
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
