/**
 * Test Script for Video Ad Generation Pipeline
 * Tests: TTS (minimax/speech-02-hd) -> Talking Head (LivePortrait)
 * 
 * Usage: npx ts-node scripts/test-video-ad-pipeline.ts
 */

import fs from 'fs';
import path from 'path';

const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN;

// Use the face image from testing-assets or production
const TEST_FACE_URL = "https://www.editur.ai/api/files/images/cmj7j5p9l0000qf34odpv70vl_1766928387080_azeem_dp_whitebg.jpeg";
const TEST_SCRIPT = "Stop scrolling if you want to save time creating videos. I discovered this amazing AI tool that creates professional videos in minutes. Click the link below to try it now!";

// BEST Replicate models for video ad generation
const MODELS = {
    // TTS - minimax speech is highest quality on Replicate
    tts: "minimax/speech-02-hd",
    // LivePortrait - expressive avatar animation
    livePortrait: "fofr/live-portrait",
    // Alternative: Wav2Lip for lip-sync
    wav2lip: "devxpy/cog-wav2lip:8d65e3f4f4298520e079198b493c25adfc43c058ffec924f2aabd0f3e84ea1c4",
    // SadTalker alternative
    sadTalker: "cjwbw/sadtalker:3aa3dac9353cc4d6bd62a8f95957bd844003b401ca4e4a9b33baa574c549d376",
};

async function waitForPrediction(predictionId: string): Promise<any> {
    console.log(`\n⏳ Waiting for prediction ${predictionId}...`);

    let attempts = 0;
    while (attempts < 120) { // Max 4 minutes
        await new Promise(r => setTimeout(r, 2000));
        attempts++;

        const response = await fetch(`https://api.replicate.com/v1/predictions/${predictionId}`, {
            headers: { "Authorization": `Bearer ${REPLICATE_API_TOKEN}` }
        });

        const data = await response.json();
        const statusEmoji = data.status === 'processing' ? '🔄' : data.status === 'succeeded' ? '✅' : '⏳';
        console.log(`   ${statusEmoji} Status: ${data.status} (attempt ${attempts})`);

        if (data.status === 'succeeded') {
            return data;
        } else if (data.status === 'failed' || data.status === 'canceled') {
            console.error("   Error details:", JSON.stringify(data.error || data.logs || "Unknown error"));
            throw new Error(`Prediction failed: ${JSON.stringify(data.error)}`);
        }
    }
    throw new Error("Prediction timeout after 4 minutes");
}

async function generateTTS(text: string): Promise<string> {
    console.log("\n🎤 Step 1: Generating TTS audio with coqui/xtts...");
    console.log(`   Text: "${text.substring(0, 60)}..."`);

    // Using Coqui XTTS which has reliable default voice
    const response = await fetch("https://api.replicate.com/v1/predictions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${REPLICATE_API_TOKEN}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            version: "684bc3855b37866c0c65add2ff39c78f3dea3f4ff103a436465326e0f438d55e",
            input: {
                text: text.substring(0, 400),
                language: "en",
                // Use a public speaker sample that works
                speaker: "https://replicate.delivery/pbxt/Jt79w0xsT64R1JsiJ0LQRL8UcWspg5J4RFrU6YwEKpOT1ukS/male.wav"
            }
        })
    });

    if (!response.ok) {
        const error = await response.text();
        console.error("TTS API Response:", error);
        throw new Error(`TTS API error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    console.log(`   TTS Prediction ID: ${data.id}`);

    // Wait for completion
    const result = await waitForPrediction(data.id);

    // Output is the audio URL directly
    const audioUrl = result.output;

    console.log(`✅ TTS Audio URL: ${audioUrl}`);
    return audioUrl;
}

async function generateTalkingHeadWithSadTalker(faceUrl: string, audioUrl: string): Promise<string> {
    console.log("\n🎬 Step 2: Generating Talking Head with SadTalker...");
    console.log(`   Face: ${faceUrl}`);
    console.log(`   Audio: ${audioUrl}`);

    // Wait a bit to avoid rate limiting (Replicate free tier)
    console.log("   ⏳ Waiting 10s to avoid rate limit...");
    await new Promise(r => setTimeout(r, 10000));

    const response = await fetch("https://api.replicate.com/v1/predictions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${REPLICATE_API_TOKEN}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            version: MODELS.sadTalker.split(':')[1],
            input: {
                source_image: faceUrl,
                driven_audio: audioUrl,
                preprocess: "crop",       // crop, resize, full, or extcrop
                still_mode: false,        // Fewer head movements
                use_enhancer: true,       // Better quality
                result_format: "mp4"
            }
        })
    });

    if (!response.ok) {
        const error = await response.text();
        console.error("SadTalker API error:", error);
        throw new Error(`SadTalker API error: ${response.status}`);
    }

    const data = await response.json();
    console.log(`   SadTalker Prediction ID: ${data.id}`);

    const result = await waitForPrediction(data.id);
    const videoUrl = result.output;

    console.log(`✅ Talking Head Video: ${videoUrl}`);
    return videoUrl;
}

async function downloadFile(url: string, outputPath: string): Promise<void> {
    console.log(`\n📥 Downloading to: ${outputPath}`);

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Download failed: ${response.status}`);
    }

    const buffer = await response.arrayBuffer();
    fs.writeFileSync(outputPath, Buffer.from(buffer));

    const stats = fs.statSync(outputPath);
    console.log(`✅ Saved! Size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
}

async function main() {
    console.log("╔══════════════════════════════════════════════════════════╗");
    console.log("║         VIDEO AD PIPELINE TEST (Replicate)               ║");
    console.log("╠══════════════════════════════════════════════════════════╣");
    console.log("║  TTS: minimax/speech-02-hd                               ║");
    console.log("║  Avatar: SadTalker                                       ║");
    console.log("╚══════════════════════════════════════════════════════════╝\n");

    if (!REPLICATE_API_TOKEN) {
        console.error("❌ REPLICATE_API_TOKEN not set!");
        console.log("   Run: export REPLICATE_API_TOKEN=r8_xxx");
        process.exit(1);
    }
    console.log("✅ Replicate API Token found");

    console.log(`\n📷 Face: ${TEST_FACE_URL}`);
    console.log(`📝 Script: "${TEST_SCRIPT.substring(0, 50)}..."`);

    const startTime = Date.now();

    try {
        // Step 1: Generate TTS
        console.log("\n" + "─".repeat(50));
        const audioUrl = await generateTTS(TEST_SCRIPT);

        // Step 2: Generate Talking Head
        console.log("\n" + "─".repeat(50));
        const videoUrl = await generateTalkingHeadWithSadTalker(TEST_FACE_URL, audioUrl);

        // Step 3: Download results
        console.log("\n" + "─".repeat(50));
        const outputDir = path.join(process.cwd(), "testing-assets", "output_framing_test");
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const timestamp = Date.now();
        const audioPath = path.join(outputDir, `audio_${timestamp}.wav`);
        const videoPath = path.join(outputDir, `talking_head_${timestamp}.mp4`);

        await downloadFile(audioUrl, audioPath);
        await downloadFile(videoUrl, videoPath);

        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

        console.log("\n╔══════════════════════════════════════════════════════════╗");
        console.log("║                 ✅ PIPELINE TEST PASSED                  ║");
        console.log("╠══════════════════════════════════════════════════════════╣");
        console.log(`║  Audio: ${audioPath.substring(audioPath.lastIndexOf('/') + 1).padEnd(44)}║`);
        console.log(`║  Video: ${videoPath.substring(videoPath.lastIndexOf('/') + 1).padEnd(44)}║`);
        console.log(`║  Time:  ${elapsed}s${"".padEnd(46 - elapsed.length)}║`);
        console.log("╚══════════════════════════════════════════════════════════╝");

    } catch (error: any) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        console.error("\n╔══════════════════════════════════════════════════════════╗");
        console.error("║                 ❌ PIPELINE TEST FAILED                  ║");
        console.error("╠══════════════════════════════════════════════════════════╣");
        console.error(`║  Error: ${error.message?.substring(0, 44) || 'Unknown'}${"".padEnd(Math.max(0, 44 - (error.message?.length || 7)))}║`);
        console.error(`║  Time:  ${elapsed}s${"".padEnd(46 - elapsed.length)}║`);
        console.error("╚══════════════════════════════════════════════════════════╝");
        process.exit(1);
    }
}

main();
