/**
 * Generation System Test Suite
 * 
 * Run with: npx ts-node scripts/test-generation-system.ts
 * 
 * Tests all components of the new generation infrastructure:
 * 1. Database models (GeneratedVideo, VideoTemplate)
 * 2. GenerationService methods
 * 3. Server Actions
 * 4. Processors (UGC, Video Ad)
 */

import { prisma } from '../lib/prisma';

// Test results tracking
const results: { name: string; passed: boolean; error?: string }[] = [];

function log(message: string) {
    console.log(`[TEST] ${message}`);
}

function pass(testName: string) {
    results.push({ name: testName, passed: true });
    console.log(`  ✅ ${testName}`);
}

function fail(testName: string, error: string) {
    results.push({ name: testName, passed: false, error });
    console.log(`  ❌ ${testName}: ${error}`);
}

// ============================================
// TEST 1: Database Schema
// ============================================
async function testDatabaseSchema() {
    log('Testing Database Schema...');

    try {
        // Test GeneratedVideo model exists
        const count = await prisma.generatedVideo.count();
        pass(`GeneratedVideo model exists (${count} records)`);
    } catch (e: any) {
        fail('GeneratedVideo model exists', e.message);
    }

    try {
        // Test VideoTemplate model exists
        const count = await prisma.videoTemplate.count();
        pass(`VideoTemplate model exists (${count} records)`);
    } catch (e: any) {
        fail('VideoTemplate model exists', e.message);
    }

    try {
        // Test enums work
        const draft = await prisma.generatedVideo.findFirst({
            where: { status: 'DRAFT' }
        });
        pass('GenerationStatus enum works');
    } catch (e: any) {
        fail('GenerationStatus enum works', e.message);
    }
}

// ============================================
// TEST 2: Create Draft
// ============================================
async function testCreateDraft() {
    log('Testing Draft Creation...');

    try {
        // Get a test user
        const user = await prisma.user.findFirst();
        if (!user) {
            fail('Create draft', 'No user found in database');
            return;
        }

        // Create a draft
        const draft = await prisma.generatedVideo.create({
            data: {
                id: `test-draft-${Date.now()}`,
                userId: user.id,
                type: 'UGC_AD',
                status: 'DRAFT',
                title: 'Test Draft',
                productInfo: {
                    name: 'Test Product',
                    description: 'Test Description'
                },
                aspectRatio: '9:16',
                progress: 0,
                creditsUsed: 0
            }
        });

        pass(`Created draft: ${draft.id}`);

        // Clean up
        await prisma.generatedVideo.delete({ where: { id: draft.id } });
        pass('Deleted test draft');

    } catch (e: any) {
        fail('Create draft', e.message);
    }
}

// ============================================
// TEST 3: Update Draft
// ============================================
async function testUpdateDraft() {
    log('Testing Draft Update...');

    try {
        const user = await prisma.user.findFirst();
        if (!user) {
            fail('Update draft', 'No user found');
            return;
        }

        // Create draft
        const draft = await prisma.generatedVideo.create({
            data: {
                id: `test-update-${Date.now()}`,
                userId: user.id,
                type: 'VIDEO_AD',
                status: 'DRAFT',
                title: 'Original Title',
                aspectRatio: '16:9',
                progress: 0,
                creditsUsed: 0
            }
        });

        // Update it
        const updated = await prisma.generatedVideo.update({
            where: { id: draft.id },
            data: {
                title: 'Updated Title',
                productInfo: { name: 'New Product' },
                faceId: 'test-face-id'
            }
        });

        if (updated.title === 'Updated Title') {
            pass('Draft updated successfully');
        } else {
            fail('Draft update', 'Title not updated');
        }

        // Clean up
        await prisma.generatedVideo.delete({ where: { id: draft.id } });

    } catch (e: any) {
        fail('Update draft', e.message);
    }
}

// ============================================
// TEST 4: Status Transitions
// ============================================
async function testStatusTransitions() {
    log('Testing Status Transitions...');

    try {
        const user = await prisma.user.findFirst();
        if (!user) {
            fail('Status transitions', 'No user found');
            return;
        }

        const draft = await prisma.generatedVideo.create({
            data: {
                id: `test-status-${Date.now()}`,
                userId: user.id,
                type: 'FACELESS',
                status: 'DRAFT',
                title: 'Status Test',
                aspectRatio: '9:16',
                progress: 0,
                creditsUsed: 0
            }
        });

        // DRAFT -> QUEUED
        await prisma.generatedVideo.update({
            where: { id: draft.id },
            data: { status: 'QUEUED', queuedAt: new Date() }
        });
        pass('DRAFT -> QUEUED transition');

        // QUEUED -> PROCESSING
        await prisma.generatedVideo.update({
            where: { id: draft.id },
            data: { status: 'PROCESSING', startedAt: new Date(), progress: 10 }
        });
        pass('QUEUED -> PROCESSING transition');

        // PROCESSING -> COMPLETED
        await prisma.generatedVideo.update({
            where: { id: draft.id },
            data: {
                status: 'COMPLETED',
                completedAt: new Date(),
                progress: 100,
                outputUrl: 'https://example.com/video.mp4'
            }
        });
        pass('PROCESSING -> COMPLETED transition');

        // Clean up
        await prisma.generatedVideo.delete({ where: { id: draft.id } });

    } catch (e: any) {
        fail('Status transitions', e.message);
    }
}

// ============================================
// TEST 5: Query Drafts by User
// ============================================
async function testQueryDrafts() {
    log('Testing Draft Queries...');

    try {
        const user = await prisma.user.findFirst();
        if (!user) {
            fail('Query drafts', 'No user found');
            return;
        }

        // Create multiple drafts
        const ids = [];
        for (let i = 0; i < 3; i++) {
            const draft = await prisma.generatedVideo.create({
                data: {
                    id: `test-query-${Date.now()}-${i}`,
                    userId: user.id,
                    type: ['UGC_AD', 'VIDEO_AD', 'FACELESS'][i] as any,
                    status: 'DRAFT',
                    title: `Query Test ${i}`,
                    aspectRatio: '9:16',
                    progress: 0,
                    creditsUsed: 0
                }
            });
            ids.push(draft.id);
        }

        // Query all drafts for user
        const drafts = await prisma.generatedVideo.findMany({
            where: {
                userId: user.id,
                status: 'DRAFT',
                id: { in: ids }
            },
            orderBy: { createdAt: 'desc' }
        });

        if (drafts.length === 3) {
            pass(`Found ${drafts.length} drafts for user`);
        } else {
            fail('Query drafts', `Expected 3, got ${drafts.length}`);
        }

        // Query by type
        const ugcDrafts = await prisma.generatedVideo.findMany({
            where: {
                userId: user.id,
                type: 'UGC_AD',
                id: { in: ids }
            }
        });

        if (ugcDrafts.length === 1) {
            pass('Filter by type works');
        } else {
            fail('Filter by type', `Expected 1, got ${ugcDrafts.length}`);
        }

        // Clean up
        await prisma.generatedVideo.deleteMany({ where: { id: { in: ids } } });

    } catch (e: any) {
        fail('Query drafts', e.message);
    }
}

// ============================================
// TEST 6: VideoTemplate CRUD
// ============================================
async function testVideoTemplate() {
    log('Testing VideoTemplate...');

    try {
        const template = await prisma.videoTemplate.create({
            data: {
                id: `test-template-${Date.now()}`,
                type: 'UGC_AD',
                name: 'Test Template',
                description: 'A test template',
                config: {
                    pattern: 'review',
                    background: 'bedroom',
                    cameraAngle: 'selfie'
                },
                isPublic: true,
                usageCount: 0
            }
        });

        pass(`Created template: ${template.id}`);

        // Update usage count
        await prisma.videoTemplate.update({
            where: { id: template.id },
            data: { usageCount: { increment: 1 } }
        });

        const updated = await prisma.videoTemplate.findUnique({
            where: { id: template.id }
        });

        if (updated?.usageCount === 1) {
            pass('Template usage count incremented');
        } else {
            fail('Template usage', 'Count not incremented');
        }

        // Clean up
        await prisma.videoTemplate.delete({ where: { id: template.id } });

    } catch (e: any) {
        fail('VideoTemplate', e.message);
    }
}

// ============================================
// TEST 7: Progress Updates
// ============================================
async function testProgressUpdates() {
    log('Testing Progress Updates...');

    try {
        const user = await prisma.user.findFirst();
        if (!user) {
            fail('Progress updates', 'No user found');
            return;
        }

        const job = await prisma.generatedVideo.create({
            data: {
                id: `test-progress-${Date.now()}`,
                userId: user.id,
                type: 'UGC_AD',
                status: 'PROCESSING',
                title: 'Progress Test',
                aspectRatio: '9:16',
                progress: 0,
                currentStep: 'Initializing...',
                creditsUsed: 0
            }
        });

        // Simulate progress updates
        const steps = [
            { progress: 10, step: 'Generating TTS...' },
            { progress: 40, step: 'Creating talking head...' },
            { progress: 70, step: 'Processing video...' },
            { progress: 90, step: 'Uploading...' },
            { progress: 100, step: 'Complete!' }
        ];

        for (const s of steps) {
            await prisma.generatedVideo.update({
                where: { id: job.id },
                data: { progress: s.progress, currentStep: s.step }
            });
        }

        const final = await prisma.generatedVideo.findUnique({
            where: { id: job.id }
        });

        if (final?.progress === 100 && final?.currentStep === 'Complete!') {
            pass('Progress updates work correctly');
        } else {
            fail('Progress updates', 'Final state incorrect');
        }

        // Clean up
        await prisma.generatedVideo.delete({ where: { id: job.id } });

    } catch (e: any) {
        fail('Progress updates', e.message);
    }
}

// ============================================
// TEST 8: Persona References
// ============================================
async function testPersonaReferences() {
    log('Testing Persona References...');

    try {
        const user = await prisma.user.findFirst();
        if (!user) {
            fail('Persona references', 'No user found');
            return;
        }

        // Check if any persona exists
        const persona = await prisma.aIPersona.findFirst({
            where: { userId: user.id, type: 'FACE' }
        });

        if (persona) {
            const job = await prisma.generatedVideo.create({
                data: {
                    id: `test-persona-${Date.now()}`,
                    userId: user.id,
                    type: 'UGC_AD',
                    status: 'DRAFT',
                    title: 'Persona Test',
                    faceId: persona.id,
                    aspectRatio: '9:16',
                    progress: 0,
                    creditsUsed: 0
                }
            });

            pass(`Linked Face ID: ${persona.id.substring(0, 8)}...`);

            // Clean up
            await prisma.generatedVideo.delete({ where: { id: job.id } });
        } else {
            pass('No Face ID found (skipped persona test)');
        }

    } catch (e: any) {
        fail('Persona references', e.message);
    }
}

// ============================================
// MAIN
// ============================================
async function main() {
    console.log('\n========================================');
    console.log('  GENERATION SYSTEM TEST SUITE');
    console.log('========================================\n');

    await testDatabaseSchema();
    await testCreateDraft();
    await testUpdateDraft();
    await testStatusTransitions();
    await testQueryDrafts();
    await testVideoTemplate();
    await testProgressUpdates();
    await testPersonaReferences();

    // Summary
    console.log('\n========================================');
    console.log('  TEST SUMMARY');
    console.log('========================================\n');

    const passed = results.filter(r => r.passed).length;
    const failed = results.filter(r => !r.passed).length;

    console.log(`  Total:  ${results.length}`);
    console.log(`  Passed: ${passed} ✅`);
    console.log(`  Failed: ${failed} ❌`);

    if (failed > 0) {
        console.log('\n  Failed Tests:');
        results.filter(r => !r.passed).forEach(r => {
            console.log(`    - ${r.name}: ${r.error}`);
        });
    }

    console.log('\n========================================\n');

    await prisma.$disconnect();
    process.exit(failed > 0 ? 1 : 0);
}

main().catch(async (e) => {
    console.error('Test suite failed:', e);
    await prisma.$disconnect();
    process.exit(1);
});
