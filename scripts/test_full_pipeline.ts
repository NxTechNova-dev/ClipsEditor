
import { PrismaClient } from '@prisma/client';
import { executePipelineStep } from '../lib/pipelines/runner';
import { checkVideoStatus, advancePipeline } from '../lib/pipelines/orchestrator';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { uploadVideoOnly } from '../lib/api';
// Note: uploadVideoOnly is client side. We simulate upload via FS copy.

dotenv.config();

const prisma = new PrismaClient();

async function runTest() {
    const TEST_VIDEO_SOURCE = path.join(process.cwd(), 'testing-assets/aimod.mp4');
    const UPLOAD_DIR = path.join(process.cwd(), 'public/uploads/test-pipeline');

    // 1. Setup
    console.log("--- 1. Setting up Test Video ---");
    if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

    const timestamp = Date.now();
    const targetPath = path.join(UPLOAD_DIR, `${timestamp}-aimod.mp4`);
    fs.copyFileSync(TEST_VIDEO_SOURCE, targetPath);
    console.log(`Copied video to ${targetPath}`);

    // Relative path for DB
    const relativeUploadPath = `uploads/test-pipeline/${timestamp}-aimod.mp4`;

    // 2. Create DB Record
    // We need a dummy user. Find first user or generic.
    const user = await prisma.user.findFirst();
    if (!user) {
        throw new Error("No user found in DB to attach video to.");
    }

    const video = await prisma.video.create({
        data: {
            userId: user.id,
            title: `Test Pipeline ${timestamp}`,
            originalUrl: relativeUploadPath, // Use local path as URL for this test
            uploadPath: relativeUploadPath,
            duration: 60, // Dummy
            fileSize: fs.statSync(targetPath).size,
            status: 'QUEUED',
        }
    });
    console.log(`Created Video ID: ${video.id}`);

    // 3. Start Transcription (Simulate process/route.ts)
    console.log("\n--- 2. Starting Transcription (External Job) ---");

    // Need Data URI for Fal/Replicate if using local
    const audioData = fs.readFileSync(targetPath);
    const b64 = audioData.toString('base64');
    const audioInput = `data:video/mp4;base64,${b64}`;

    console.log("Payload prepared (Base64). Sending to Pipeline Step 'transcription'...");

    const result = await executePipelineStep('LONG_TO_SHORT', 'transcription', { audioUrl: audioInput });
    console.log("Pipeline Step Result:", result);

    const externalJobId = result.jobId || result.request_id || result.id;
    if (!externalJobId) throw new Error("No external Job ID returned");

    const providerPrefix = result.provider === 'FAL' ? 'FAL:' : 'REPLICATE:';
    console.log(`External Job ID: ${externalJobId} (Provider: ${result.provider})`);

    // Update DB to TRANSCRIBING
    await prisma.video.update({
        where: { id: video.id },
        data: {
            status: 'TRANSCRIBING',
            externalJobId: providerPrefix + externalJobId
        }
    });

    // 4. Poll Loop
    console.log("\n--- 3. Polling Status (Orchestrator) ---");

    let complete = false;
    let attempts = 0;
    while (!complete && attempts < 60) { // 3 mins timeout
        attempts++;
        await new Promise(r => setTimeout(r, 3000));

        console.log(`\nPoll Attempt ${attempts}...`);
        const statusResult = await checkVideoStatus(video.id);
        console.log(` > Status: ${statusResult.status} | Msg: ${statusResult.message}`);

        if (statusResult.status === 'ANALYZING' && statusResult.transcript) {
            console.log(" > TRANSCRIPTION COMPLETE! Orchestrator returned transcript.");
            console.log(" > Triggering Advance Pipeline...");
            await advancePipeline(video.id, statusResult.transcript);

            // Check final status
            const finalVideo = await prisma.video.findUnique({ where: { id: video.id } });
            console.log(` > Final DB Status: ${finalVideo?.status}`);

            if (finalVideo?.status === 'COMPLETED') {
                console.log("\n--- TEST PASSED: Video Completed Successfully ---");
                complete = true;
            } else {
                console.log("\n--- TEST PARTIAL: Finished Advance, but status is " + finalVideo?.status);
            }
        } else if (statusResult.status === 'COMPLETED') {
            console.log("Detecting COMPLETED without explicit advance step (maybe done internally?)");
            complete = true;
        } else if (statusResult.status === 'FAILED') {
            console.log("--- TEST FAILED: Status became FAILED ---");
            complete = true;
        }
    }
}

runTest()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
