"use strict";
/**
 * Test script for face enhancement using Replicate GFPGAN via raw API
 * 
 * Usage: npx ts-node scripts/test-face-enhance.ts
 */

import fs from "fs";
import path from "path";

async function testFaceEnhancement() {
    console.log("=== FACE ENHANCEMENT TEST (RAW API) ===\n");

    // 1. Check for Replicate API Token
    const token = process.env.REPLICATE_API_TOKEN;
    if (!token) {
        console.error("❌ REPLICATE_API_TOKEN not set in environment!");
        console.log("Set it with: export REPLICATE_API_TOKEN=r8_your_token");
        process.exit(1);
    }
    console.log("✅ Replicate API Token found");

    // 2. Test image URL
    const testImageUrl = "https://www.editur.ai/api/files/images/cmj7j5p9l0000qf34odpv70vl_1766928387080_azeem_dp_whitebg.jpeg";
    console.log(`\n📷 Testing with image: ${testImageUrl}`);

    // 3. Create prediction via raw API
    console.log("\n🔄 Creating Replicate prediction...");

    try {
        // Create prediction
        const createRes = await fetch("https://api.replicate.com/v1/predictions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json",
                "Prefer": "wait"  // Wait for completion
            },
            body: JSON.stringify({
                version: "0fbacf7afc6c144e5be9767cff80f25aff23e52b0708f17e20f9879b2f21516c",
                input: {
                    img: testImageUrl,
                    version: "v1.4",
                    scale: 2
                }
            })
        });

        console.log(`Create response status: ${createRes.status}`);
        const createData = await createRes.json();
        console.log("Create response:", JSON.stringify(createData, null, 2));

        if (!createRes.ok) {
            console.error("❌ Failed to create prediction:", createData);
            return;
        }

        // Check output
        const output = createData.output;
        console.log("\n📤 Output:", output);

        if (!output) {
            console.log("Status:", createData.status);
            if (createData.status === "processing" || createData.status === "starting") {
                console.log("⏳ Still processing... Would need to poll for result");
                console.log("Prediction ID:", createData.id);
            }
            return;
        }

        // Download result
        console.log(`\n📥 Downloading result from: ${output}`);

        const response = await fetch(output);
        if (!response.ok) {
            console.error(`❌ Failed to download: ${response.status}`);
            return;
        }

        const buffer = Buffer.from(await response.arrayBuffer());

        // Save to output folder
        const outputDir = path.join(process.cwd(), "public", "storage", "training", "face");
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const outputPath = path.join(outputDir, `test_enhanced_${Date.now()}.jpg`);
        fs.writeFileSync(outputPath, buffer);

        console.log(`✅ Saved enhanced image to: ${outputPath}`);
        console.log(`📊 File size: ${(buffer.length / 1024).toFixed(1)} KB`);

        console.log("\n=== TEST PASSED ===");

    } catch (error: any) {
        console.error("\n❌ ERROR:", error.message);
        console.log("\n=== TEST FAILED ===");
    }
}

testFaceEnhancement().catch(console.error);
