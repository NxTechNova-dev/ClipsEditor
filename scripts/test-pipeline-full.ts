import { PrismaClient } from '@prisma/client';
import { executePipelineStep } from '../lib/pipelines/runner';
import { transliterateWordTimestamps } from '../lib/transliteration';

const prisma = new PrismaClient();

async function main() {
    console.log("----------------------------------------");
    console.log("🧪 PIPELINE & CONFIGURATION TEST");
    console.log("----------------------------------------");

    // 1. Check App Settings
    process.env.REPLICATE_API_TOKEN = 'r8_NKv46OzIjR0kwaCVDhkDjxYWgLfRV6d1qjaM4'; // Force override for test

    console.log("\n1. Checking AppSettings...");
    const settings = await prisma.appSettings.findFirst();

    // User requested models
    const TARGET_TEXT_MODEL = 'openai/gpt-5';
    const TARGET_TRANSCRIPTION_MODEL = 'victor-upmeet/whisperx:84d2ad2d6194fe98a17d2b60bef1c7f910c46b2f6fd38996ca457afd9c8abfcb';

    if (!settings) {
        console.error("❌ No AppSettings found! Creating one...");
        await prisma.appSettings.create({
            data: {
                defaultTextModel: TARGET_TEXT_MODEL,
                defaultTranscriptionModel: TARGET_TRANSCRIPTION_MODEL
            }
        });
    } else {
        console.log("⚙️ Updating AppSettings to enforce Replicate defaults...");
        await prisma.appSettings.update({
            where: { id: settings.id },
            data: {
                defaultTextModel: TARGET_TEXT_MODEL,
                defaultTranscriptionModel: TARGET_TRANSCRIPTION_MODEL
            }
        });
    }

    const updatedSettings = await prisma.appSettings.findFirst();
    console.log("✅ AppSettings Configured:");
    console.log(`   - Default Text Model: ${updatedSettings?.defaultTextModel}`);
    console.log(`   - Default Transcription Model: ${updatedSettings?.defaultTranscriptionModel}`);

    if (updatedSettings?.defaultTranscriptionModel === TARGET_TRANSCRIPTION_MODEL) {
        console.log("   ✅ Default Transcription Model is correctly set to Customized WhisperX");
    } else {
        console.log("   ⚠️ Default Transcription Model is NOT set to target. Got: " + updatedSettings?.defaultTranscriptionModel);
    }


    // 2. Simulate Transliteration (Romanization)
    console.log("\n2. Testing Romanization Logic (Urdu/Hindi)...");

    // Mock Data mimicking a Hindi/Urdu segment
    const mockTimestamps = {
        text: "یہ ایک ٹیسٹ ہے۔", // "Yeh aik test hai"
        segments: [
            {
                id: 1,
                start: 0,
                end: 2,
                text: "یہ ایک ٹیسٹ ہے۔",
                words: [
                    { word: "یہ", start: 0, end: 0.5 },
                    { word: "ایک", start: 0.5, end: 1.0 },
                    { word: "ٹیسٹ", start: 1.0, end: 1.5 },
                    { word: "ہے۔", start: 1.5, end: 2.0 }
                ]
            }
        ]
    };

    console.log("   Input (Native):", mockTimestamps.text);

    // Force 'hi' or 'ur' code
    const langCode = 'ur';
    console.log(`   Target Language: ${langCode} (Transliteration Enabled)`);

    try {
        const result = await transliterateWordTimestamps(mockTimestamps, langCode);
        console.log("   Output (Romanized):", result.text);

        // Simple check
        if (/[a-zA-Z]/.test(result.text)) {
            console.log("   ✅ Romanization Successful (Contains Latin characters)");
        } else {
            console.error("   ❌ Romanization Failed (Still Native Script)");
        }
    } catch (e) {
        console.error("   ❌ Romanization Error:", e);
    }

    console.log("\n----------------------------------------");
    console.log("Test Complete.");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
