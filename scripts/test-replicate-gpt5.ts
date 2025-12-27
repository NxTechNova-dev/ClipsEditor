
import dotenv from 'dotenv';
import path from 'path';
import { transliterateText } from '../lib/transliteration';

// Load env
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function main() {
    console.log("🚀 Testing Production Failure Scenario");

    // 1. Simulate what happens in production if model is "openai/gpt-5"
    const modelId = 'openai/gpt-5';
    const text = "کار engine اس car کو چلا رہا ہے hence prove no one has created the car";

    console.log(`\nInput Text: "${text}"`);
    console.log(`Target Model: "${modelId}"`);
    console.log(`Replicate Token Present: ${!!process.env.REPLICATE_API_TOKEN}`);

    try {
        // We bypass the AppSettings lookup and call the helper directly with the modelId
        // But transliterateText inside lib/transliteration.ts looks up AppSettings internally...
        // Wait, the helper `transliterateText` looks up DB.
        // So we should mock DB or use the lower level `transliterateBatch` if exportable.
        // Actually, let's just modify the script to import the SAFE BATCHED helper if possible, 
        // OR just blindly call `transliterateText` and hope it picks up the default or we can force it.

        // Actually `transliterateText` reads from DB. 
        // PROPOSAL: I will modify `transliteration.ts` temporarily to accept a forced model, or I will use `transliterateSafeBatched` if exported?
        // It is NOT exported. `transliterateWordTimestamps` is exported.

        console.log("running transliterateWordTimestamps with forced internal logic override logic if possible...");

        // Actually, verify-javed.ts worked because it failed to find AppSettings (script has no DB connection usually?) and defaulted to 'replicate/meta/llama-3...'?
        // Let's check if verify-javed initializes Prisma. It doesn't seem to explicitly connect, but imports it.
        // If DB connection fails, it might throw or return null.

        // Let's try to mimic the `transliterateSafeBatched` logic directly here to isolate the Replicate call.
        const Replicate = require('replicate');
        const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

        console.log("Attempting direct Replicate run with 'openai/gpt-5'...");

        const output = await replicate.run('openai/gpt-5', {
            input: {
                prompt: "Transliterate to Roman Urdu: سلام",
                max_length: 100
            }
        });

        console.log("✅ Replicate Output:", output);

    } catch (e: any) {
        console.error("❌ FAILURE CONFIRMED:", e.message);
        if (e.response) {
            console.error("Response Status:", e.response.status);
            console.error("Response Data:", e.response.data);
        }
    }
}

main();
