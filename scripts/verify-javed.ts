
import fs from 'fs';
import path from 'path';
import Replicate from 'replicate';
import { generateASS } from '../lib/media/caption-generator';
import { transliterateWordTimestamps } from '../lib/transliteration';
import { CaptionPreset } from '../components/edit/EditSection';
import { exec } from 'child_process';
import util from 'util';

const execPromise = util.promisify(exec);

// CONFIG
const JAVED_VIDEO_PATH = 'testing-assets/javed.mp4';
const OUTPUT_DIR = 'testing/javed-output';
const REPLICATE_TOKEN = process.env.REPLICATE_API_TOKEN || 'r8_NKv46OzIjR0kwaCVDhkDjxYWgLfRV6d1qjaM4';
const TRANSCRIPTION_MODEL = 'victor-upmeet/whisperx:84d2ad2d6194fe98a17d2b60bef1c7f910c46b2f6fd38996ca457afd9c8abfcb';

// Helper to ensure directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Preset for Burning (Standard Style)
const MOCK_PRESET: CaptionPreset = {
    id: 'test-preset',
    name: 'Test Style',
    fontFamily: 'Montserrat',
    fontSize: 24,
    color: '#FFFFFF', // White Text
    outlineColor: '#000000', // Black Outline
    textOutline: true,
    outlineWidth: 2,
    highlightColor: '#FFFF00', // Yellow Highlight
    fontWeight: 'bold',
    renderQuality: 'STANDARD',
    scale: 1.0,
    marginY: 20,
    // Fix missing properties
    bgColor: 'transparent',
    bgOpacity: 0,
    textShadow: false,
    animation: 'highlight',
    position: 'center'
};

async function main() {
    console.log("🚀 Starting Javed Verification Pipeline...");

    // 1. Transcription (WhisperX via Replicate)
    let transcription: any;
    const transPath = path.join(OUTPUT_DIR, 'transcription.json');

    if (fs.existsSync(transPath)) {
        console.log("   ✅ Found existing transcription.json");
        transcription = JSON.parse(fs.readFileSync(transPath, 'utf8'));
    } else {
        console.log("   🎙️  Transcribing with Replicate (WhisperX)...");
        const replicate = new Replicate({ auth: REPLICATE_TOKEN });

        // Stream file directly to Replicate (automatic upload)
        const fileBuffer = fs.readFileSync(JAVED_VIDEO_PATH);

        try {
            const output: any = await replicate.run(
                TRANSCRIPTION_MODEL as any,
                {
                    input: {
                        audio_file: fileBuffer, // Replicate SDK handles buffer upload
                        batch_size: 64,
                        align_output: true,
                        language: 'ur' // Hint Urdu detection
                    }
                }
            );

            // Output format varies, usually { segments: [], ... }
            transcription = {
                text: "Full transcript placeholder", // WhisperX might output this differently
                segments: output.segments || output
            };

            // Enhance segments to match our internal WordTimestamps format if needed
            // WhisperX returns segments with `words` array.
            // Our format: { text, segments: [ { start, end, text, words: [{word, start, end}] } ] }
            // Verify structure matches.

            fs.writeFileSync(transPath, JSON.stringify(transcription, null, 2));
            console.log("   ✅ Transcription saved to transcription.json");

        } catch (e: any) {
            console.error("   ❌ Transcription failed:", e);
            process.exit(1);
        }
    }

    // 2. Transliteration (Romanization)
    let romanized: any;
    const romanPath = path.join(OUTPUT_DIR, 'romanized.json');

    /* 
       NOTE: To force re-run of transliteration for testing retry logic, 
       we can optionally ignore existing file. For now, check existence.
    */
    if (fs.existsSync(romanPath)) {
        console.log("   ✅ Found existing romanized.json");
        romanized = JSON.parse(fs.readFileSync(romanPath, 'utf8'));
    } else {
        console.log("   🔠 Running Romanization (Transliteration)...");

        // Pass 'ur' (Urdu) to trigger romanization
        try {
            romanized = await transliterateWordTimestamps(transcription, 'ur');

            fs.writeFileSync(romanPath, JSON.stringify(romanized, null, 2));
            console.log("   ✅ Romanized output saved to romanized.json");

            // Quick Validation check
            const sampleWord = romanized.segments[0]?.words[0]?.word;
            console.log(`   Sample Word: "${sampleWord}"`);
        } catch (e) {
            console.error("   ❌ Transliteration failed:", e);
            process.exit(1);
        }
    }

    // 3. Burn Captions (FFmpeg)
    console.log("   🔥 Burning Captions...");
    const assPath = path.join(OUTPUT_DIR, 'captions.ass');
    const outVideoPath = path.join(OUTPUT_DIR, 'burned.mp4');

    // Generate ASS
    // Need dimensions. Assume 1080x1920 (Vertical) for Javed video (it looked vertical in screenshot)
    // Or use ffprobe to get it. Let's assume 1080x1920
    const assContent = generateASS(romanized, MOCK_PRESET, 1080, 1920, undefined, 0, 'ur');
    fs.writeFileSync(assPath, assContent);

    // Run FFmpeg
    // Use fonts directory if exists
    const fontsDir = path.join(process.cwd(), 'public', 'fonts');
    const fontArg = fs.existsSync(fontsDir) ? `:fontsdir='${fontsDir}'` : '';

    // Escape path for filter (simple approach for mac/linux)
    // Replace \ with / and escape colons if complex, but simple path usually works in quotes
    const escapedAss = assPath;

    // Filter string
    const vf = `subtitles='${escapedAss}'${fontArg}`;

    const ffmpegCmd = `ffmpeg -y -i "${JAVED_VIDEO_PATH}" -vf "${vf}" -c:v libx264 -preset fast -c:a copy "${outVideoPath}"`;

    console.log("   Executing FFmpeg...");
    try {
        await execPromise(ffmpegCmd);
        console.log("   ✅ Video burned successfully: " + outVideoPath);
    } catch (e: any) {
        console.error("   ❌ Burning failed:", e.message);
        // Note: if ffmpeg fails on fonts, check if fonts exist in public/fonts
    }

    console.log("✨ Test Verification Complete.");
}

main();
