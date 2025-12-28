"use strict";
/**
 * Test script for face enhancement using Replicate GFPGAN
 * 
 * Usage: npx ts-node scripts/test-face-enhance.ts
 */

import Replicate from "replicate";
import fs from "fs";
import path from "path";

async function testFaceEnhancement() {
    console.log("=== FACE ENHANCEMENT TEST ===\n");

    // 1. Check for Replicate API Token
    const token = process.env.REPLICATE_API_TOKEN;
    if (!token) {
        console.error("❌ REPLICATE_API_TOKEN not set in environment!");
        console.log("Set it with: export REPLICATE_API_TOKEN=r8_your_token");
        process.exit(1);
    }
    console.log("✅ Replicate API Token found");

    // 2. Initialize Replicate client
    const replicate = new Replicate({ auth: token });
    console.log("✅ Replicate client initialized");

    // 3. Use a public test image URL (since Replicate needs public URLs)
    // We'll use a well-known public face image for testing
    const testImageUrl = "https://replicate.delivery/pbxt/KgXvJqKo4ELjNr9qGGmGvM8dMWB38RGLw3Q3xVcjT5bCIWQR/elon_musk.jpg";

    console.log(`\n📷 Testing with public image: ${testImageUrl}`);

    // 4. Call GFPGAN model
    console.log("\n🔄 Calling Replicate GFPGAN...");
    const modelId = "tencentarc/gfpgan:0fbacf7afc6c144e5be9767cff80f25aff23e52b0708f17e20f9879b2f21516c";

    try {
        const startTime = Date.now();

        const output = await replicate.run(modelId as `${string}/${string}:${string}`, {
            input: {
                img: testImageUrl,
                version: "v1.4",
                scale: 2
            }
        });

        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`✅ Replicate completed in ${elapsed}s`);
        console.log(`📤 Output type: ${typeof output}`);
        console.log(`📤 Output: ${JSON.stringify(output).substring(0, 200)}`);

        // 5. Download the result
        const resultUrl = typeof output === "string" ? output : (output as any)?.output;

        if (!resultUrl) {
            console.error("❌ No result URL returned from Replicate");
            return;
        }

        console.log(`\n📥 Downloading result from: ${resultUrl}`);

        const response = await fetch(resultUrl);
        if (!response.ok) {
            console.error(`❌ Failed to download: ${response.status} ${response.statusText}`);
            return;
        }

        const buffer = Buffer.from(await response.arrayBuffer());

        // 6. Save to output folder
        const outputDir = path.join(process.cwd(), "public", "storage", "training", "face");
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const outputPath = path.join(outputDir, `test_enhanced_${Date.now()}.jpg`);
        fs.writeFileSync(outputPath, buffer);

        console.log(`✅ Saved enhanced image to: ${outputPath}`);
        console.log(`📊 File size: ${(buffer.length / 1024).toFixed(1)} KB`);

        console.log("\n=== TEST PASSED ===");
        console.log("Replicate GFPGAN is working correctly!");

    } catch (error: any) {
        console.error("\n❌ ERROR:", error.message);
        if (error.response) {
            console.error("Response status:", error.response.status);
            console.error("Response body:", await error.response.text?.() || error.response);
        }
        console.log("\n=== TEST FAILED ===");
    }
}

// Run the test
testFaceEnhancement().catch(console.error);
