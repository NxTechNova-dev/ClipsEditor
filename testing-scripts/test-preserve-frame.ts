import { PrismaClient } from '@prisma/client';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execAsync = promisify(exec);
const prisma = new PrismaClient();

async function testPreserveFrameMode() {
    console.log('\n🧪 TESTING PRESERVE_FRAME MODE\n');

    try {
        // 1. Find or create admin user
        let adminUser = await prisma.user.findFirst({
            where: { email: 'admin@admin.com' }
        });

        if (!adminUser) {
            console.log('Creating admin user...');
            adminUser = await prisma.user.create({
                data: {
                    email: 'admin@admin.com',
                    name: 'Admin User',
                    role: 'ADMIN',
                    credits: 999999
                }
            });
        } else {
            console.log('✓ Found admin user:', adminUser.email);
        }

        // 2. Upload test video
        const testVideoPath = path.resolve('testing-assets/skills5.mp4');
        if (!fs.existsSync(testVideoPath)) {
            throw new Error(`Test video not found: ${testVideoPath}`);
        }

        console.log('✓ Test video exists:', testVideoPath);

        // Get video stats
        const stats = fs.statSync(testVideoPath);
        console.log(`  File size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

        // 3. Create video record
        const video = await prisma.video.create({
            data: {
                userId: adminUser.id,
                title: 'Test PRESERVE_FRAME Skills5',
                filename: 'skills5.mp4',
                uploadPath: testVideoPath,
                originalUrl: testVideoPath,
                duration: 60,
                fileSize: stats.size,
                status: 'PROCESSING',
                externalJobId: `test_${Date.now()}`,
                framingMode: 'PRESERVE_FRAME'
            }
        });

        console.log('✓ Created video record:', video.id);

        // 4. Create a fake AI result with 3 clips
        const aiResult = {
            clips: [
                {
                    title: 'Test Clip 1 - PRESERVE_FRAME',
                    start: 0,
                    end: 15,
                    reason: 'Testing preserve frame mode clip 1',
                    filename: 'test_clip_1.mp4'
                },
                {
                    title: 'Test Clip 2 - PRESERVE_FRAME',
                    start: 15,
                    end: 30,
                    reason: 'Testing preserve frame mode clip 2',
                    filename: 'test_clip_2.mp4'
                },
                {
                    title: 'Test Clip 3 - PRESERVE_FRAME',
                    start: 30,
                    end: 45,
                    reason: 'Testing preserve frame mode clip 3',
                    filename: 'test_clip_3.mp4'
                }
            ]
        };

        console.log('✓ Created AI result with 3 clips');

        // 5. Prepare Python script args
        const clipsPlanPath = path.resolve(`testing-scripts/test_clips_${video.id}.json`);
        fs.writeFileSync(clipsPlanPath, JSON.stringify(aiResult.clips, null, 2));

        console.log('✓ Saved clips plan to:', clipsPlanPath);

        // 6. Run Python processing with PRESERVE_FRAME mode
        const pythonScript = path.resolve('scripts/process_clips.py');
        const outputDir = path.resolve(`testing-scripts/output_${video.id}`);

        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const pythonArgs = [
            pythonScript,
            '--video', testVideoPath,
            '--clips-json', clipsPlanPath,
            '--output-dir', outputDir,
            '--framing-mode', 'PRESERVE_FRAME',
            '--target-width', '1080',
            '--height', '1920'
        ];

        console.log('\n🐍 Running Python script:');
        console.log('python3', pythonArgs.join(' '));
        console.log('');

        // Use spawn instead of exec to properly handle path arguments
        const { spawn } = await import('child_process');
        const pythonProcess = spawn('python3', pythonArgs, {
            cwd: path.resolve('.'),
            stdio: ['ignore', 'pipe', 'pipe']
        });

        let stdout = '';
        let stderr = '';

        pythonProcess.stdout.on('data', (data) => {
            stdout += data.toString();
        });

        pythonProcess.stderr.on('data', (data) => {
            stderr += data.toString();
        });

        await new Promise((resolve, reject) => {
            pythonProcess.on('close', (code) => {
                if (code === 0) {
                    resolve(null);
                } else {
                    reject(new Error(`Python exited with code ${code}. Stderr: ${stderr}`));
                }
            });
        });

        console.log('Python stdout:', stdout);
        if (stderr) console.log('Python stderr:', stderr);

        // 7. Parse Python output
        const lines = stdout.trim().split('\n');
        let processedClips: any[] = [];

        for (let i = lines.length - 1; i >= Math.max(0, lines.length - 5); i--) {
            try {
                const parsed = JSON.parse(lines[i]);
                if (Array.isArray(parsed)) {
                    processedClips = parsed;
                    break;
                }
            } catch (e) {
                // Not JSON
            }
        }

        if (processedClips.length === 0) {
            throw new Error('Python script produced 0 clips');
        }

        console.log(`\n✓ Python produced ${processedClips.length} clips`);

        // 8. Save clips to database
        for (let i = 0; i < processedClips.length; i++) {
            const processed = processedClips[i];
            const meta = aiResult.clips[i];

            const publicUrl = `/api/storage/outputs/${video.id}/${processed.filename}`;

            console.log(`\n  Creating clip ${i + 1}:`, meta.title);
            console.log(`    File: ${processed.filename}`);
            console.log(`    Width: ${processed.width}, Height: ${processed.height}`);
            console.log(`    Framing: ${processed.framing_mode}`);

            try {
                const newClip = await prisma.clip.create({
                    data: {
                        videoId: video.id,
                        title: meta.title,
                        url: publicUrl,
                        trimmedUrl: null,
                        startTime: meta.start,
                        endTime: meta.end,
                        duration: meta.end - meta.start,
                        filename: processed.filename,
                        reason: meta.reason,
                        processingId: video.externalJobId
                    }
                });

                await prisma.clipRendition.create({
                    data: {
                        clipId: newClip.id,
                        type: 'FRAMED',
                        url: publicUrl,
                        framingMode: processed.framing_mode,
                        width: processed.width,
                        height: processed.height
                    }
                });

                console.log(`    ✓ Saved to database (ID: ${newClip.id})`);

            } catch (dbError: any) {
                console.error(`    ✗ Database error:`, dbError.message);
                throw dbError;
            }
        }

        // 9. Update video status
        await prisma.video.update({
            where: { id: video.id },
            data: { status: 'COMPLETED' }
        });

        console.log('\n✅ TEST SUCCESSFUL!');
        console.log(`   Created ${processedClips.length} clips in PRESERVE_FRAME mode`);
        console.log(`   Video ID: ${video.id}`);
        console.log(`   Output directory: ${outputDir}`);

    } catch (error: any) {
        console.error('\n❌ TEST FAILED:', error.message);
        console.error(error.stack);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

testPreserveFrameMode();
