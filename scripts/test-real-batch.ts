
import Replicate from 'replicate';

// Test with EXACT same logic as production
async function main() {
    console.log("🧪 Testing REAL BATCH Romanization with openai/gpt-5");

    const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN || '' });

    // Real Urdu words from the screenshot
    const testWords = [
        "کوئی",
        "بھی",
        "سوال",
        "کرنے",
        "کی",
        "ایجاز",
        "نہیں",
        "دیتا"
    ];

    const languageName = 'Urdu';
    const numberedWords = testWords.map((w, i) => `${i + 1}. ${w}`).join('\n');

    const prompt = `You are a transliteration expert for ${languageName}. Convert each word to Roman/Latin letters.

IMPORTANT RULES:
1. Transliterate each word (phonetic conversion), do NOT translate
2. Return EXACTLY ${testWords.length} lines
3. Format: NUMBER. romanized_word
4. Keep the same numbering as input
5. Preserve meaning through phonetic spelling

Words to transliterate:
${numberedWords}

Example for Urdu: "سلام" → "1. Salaam"
Example for Arabic: "مرحبا" → "1. Marhaba"

Respond with ONLY the numbered romanized words:`;

    console.log("\n📝 Prompt:");
    console.log(prompt);
    console.log("\n" + "=".repeat(80));

    try {
        console.log("\n⏳ Calling Replicate with openai/gpt-5...");
        const output = await replicate.run('openai/gpt-5' as any, {
            input: {
                prompt: prompt,
                max_length: testWords.length * 50
            }
        });

        const content = Array.isArray(output) ? output.join('') : String(output);

        console.log("\n✅ RAW OUTPUT:");
        console.log(JSON.stringify(output));
        console.log("\n📄 JOINED CONTENT:");
        console.log(content);
        console.log("\n" + "=".repeat(80));

        // Parse like production does
        const wordMap: Record<string, string> = {};
        const lines = content.split('\n').filter((l: string) => l.trim());

        console.log(`\n📊 Found ${lines.length} lines to parse`);

        for (let i = 0; i < testWords.length; i++) {
            const originalWord = testWords[i];
            let line = lines.find(l => l.trim().startsWith(`${i + 1}.`));
            if (!line && i < lines.length) line = lines[i];

            if (line) {
                const match = line.match(/^\d+\.\s*(.+)$/);
                if (match) {
                    wordMap[originalWord] = match[1].trim();
                } else {
                    const clean = line.replace(/^\d+\.\s*/, '').trim();
                    wordMap[originalWord] = clean;
                }
            } else {
                wordMap[originalWord] = originalWord; // FALLBACK
            }
        }

        console.log("\n🗺️  WORD MAP:");
        for (const [orig, roman] of Object.entries(wordMap)) {
            console.log(`  "${orig}" → "${roman}"`);
        }

        // Check if actually romanized
        const NON_LATIN_REGEX = /[\u0600-\u06FF]/;
        const romanizedText = Object.values(wordMap).join(' ');
        const hasNonLatin = NON_LATIN_REGEX.test(romanizedText);

        console.log(`\n🔍 Validation: ${hasNonLatin ? '❌ CONTAINS URDU' : '✅ ALL LATIN'}`);

    } catch (e: any) {
        console.error("\n❌ ERROR:", e.message);
        if (e.response) {
            console.error("Response:", e.response.data);
        }
    }
}

main();
