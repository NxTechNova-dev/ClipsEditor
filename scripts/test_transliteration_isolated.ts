
import { transliterateText, transliterateWordTimestamps } from "@/lib/transliteration";
import { prisma } from "@/lib/prisma";

async function testRomanization() {
    console.log("Testing Romanization directly...");

    // 1. Basic Text Test
    const urduText = "ثبوت میں تو آپکا کوئی جواب نہیں";
    console.log(`Input: ${urduText}`);

    const result = await transliterateText(urduText, 'ur');
    console.log(`Output: ${result.romanized}`);

    if (result.romanized === urduText) {
        console.error("FAILURE: Text was NOT romanized.");
    } else {
        console.log("SUCCESS: Text was romanized.");
    }

    // 2. Check Provider Config
    const settings = await prisma.appSettings.findFirst();
    console.log(`Default Text Model: ${settings?.defaultTextModel}`);

    const openRouter = await prisma.aiProvider.findFirst({ where: { slug: 'openrouter' } });
    console.log(`OpenRouter Key Present: ${!!openRouter?.apiKey}`);
    console.log(`OpenRouter Models:`, openRouter?.models);

    // 3. Mock Timestamps Test
    const mockTimestamps = {
        text: urduText,
        segments: [
            {
                id: 0,
                start: 0,
                end: 2,
                text: urduText,
                words: [
                    { word: "ثبوت", start: 0, end: 0.5 },
                    { word: "میں", start: 0.5, end: 1.0 },
                    { word: "تو", start: 1.0, end: 1.5 },
                    { word: "جواب", start: 1.5, end: 2.0 }
                ]
            }
        ]
    };

    console.log("\nTesting Timestamp Transliteration...");
    try {
        const tsResult = await transliterateWordTimestamps(mockTimestamps, 'ur');
        console.log(`TS Output Text: ${tsResult.text}`);
        console.log(`TS First Word: ${tsResult.segments[0].words?.[0].word}`);
    } catch (e) {
        console.error("Timestamp Test Failed:", e);
    }

}

testRomanization()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
