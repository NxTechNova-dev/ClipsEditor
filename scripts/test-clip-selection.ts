/**
 * Test Script: Clip Selection using existing transcript
 * 
 * Usage: npx ts-node scripts/test-clip-selection.ts
 * 
 * This script uses an existing transcription JSON to identify clips with Replicate gpt-5
 */

import Replicate from 'replicate';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

import 'dotenv/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Use existing transcript
const TRANSCRIPT_PATH = path.join(__dirname, '../testing-assets/aimod.json');
const OUTPUT_DIR = path.join(__dirname, '../testing-assets');

// Configuration
const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN;
const TEXT_MODEL = 'openai/gpt-5';

// ============= HELPERS =============

function formatTranscriptWithTimestamps(transcription: any): string {
    const segments = transcription.segments || [];

    if (segments.length === 0) {
        throw new Error('No segments found in transcription');
    }

    // Format each segment with its timestamps
    let formatted = '';
    for (const segment of segments) {
        formatted += `[${segment.start.toFixed(2)}s - ${segment.end.toFixed(2)}s] ${segment.text.trim()}\n`;
    }

    return formatted;
}

async function identifyClipsWithReplicate(transcript: string): Promise<any> {
    console.log('[2/3] Identifying clips with Replicate (openai/gpt-5)...');

    if (!REPLICATE_API_TOKEN) throw new Error('Missing REPLICATE_API_TOKEN');

    const replicate = new Replicate({ auth: REPLICATE_API_TOKEN });

    const systemPrompt = `You are an expert video editor specializing in viral short-form content.
Your task is to identify exactly 3 engaging clip segments from the transcript.

### Criteria:
1. Strong hook/opening - must grab attention immediately
2. Self-contained and coherent - makes sense on its own
3. Duration: 15-60 seconds each
4. High emotional/informational value

### Output Format (JSON array only, no markdown, no code blocks):
[{
  "start": number (seconds),
  "end": number (seconds),  
  "title": "Catchy Title",
  "filename": "safe_filename",
  "reason": "Why this is engaging",
  "virality_score": number (1-100)
}]

Return EXACTLY 3 clips as a JSON array.`;

    const prompt = `Here is the transcript with timestamps. Identify the 3 best viral clips:\n\n${transcript}`;

    console.log('   Calling model...');
    console.log(`   Transcript length: ${transcript.length} chars`);

    try {
        const output = await replicate.run(TEXT_MODEL as `${string}/${string}`, {
            input: {
                prompt: prompt,
                system_prompt: systemPrompt,
                max_tokens: 2048
            }
        });

        // Join array output if needed
        const textOutput = Array.isArray(output) ? output.join('') : String(output);
        console.log('   ✅ Model response received');
        console.log('   Raw response length:', textOutput.length);

        // Parse JSON - try to extract array
        const jsonMatch = textOutput.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }

        // Try direct parse
        return JSON.parse(textOutput);
    } catch (error: any) {
        console.error('   ❌ Model error:', error.message);
        throw error;
    }
}

// ============= MAIN =============

async function main() {
    console.log('='.repeat(60));
    console.log('CLIP SELECTION TEST');
    console.log('Transcript:', TRANSCRIPT_PATH);
    console.log('Text Model:', TEXT_MODEL);
    console.log('='.repeat(60));
    console.log('');

    try {
        // Step 1: Load existing transcript
        console.log('[1/3] Loading existing transcript...');

        if (!fs.existsSync(TRANSCRIPT_PATH)) {
            throw new Error(`Transcript file not found: ${TRANSCRIPT_PATH}`);
        }

        const transcription = JSON.parse(fs.readFileSync(TRANSCRIPT_PATH, 'utf-8'));
        console.log(`   ✅ Loaded transcript with ${transcription.segments?.length || 0} segments`);

        // Step 2: Format transcript
        const formattedTranscript = formatTranscriptWithTimestamps(transcription);
        console.log('');
        console.log('   Transcript preview (first 500 chars):');
        console.log('   ' + formattedTranscript.slice(0, 500).replace(/\n/g, '\n   '));
        console.log('');

        // Step 3: Identify clips
        const clips = await identifyClipsWithReplicate(formattedTranscript);

        // Save clips
        const clipsPath = path.join(OUTPUT_DIR, 'aimod_clips.json');
        fs.writeFileSync(clipsPath, JSON.stringify(clips, null, 2));
        console.log('[3/3] 📄 Saved clips:', clipsPath);

        // Display results
        console.log('');
        console.log('='.repeat(60));
        console.log('IDENTIFIED CLIPS:');
        console.log('='.repeat(60));

        clips.forEach((clip: any, i: number) => {
            console.log(`\n📹 Clip ${i + 1}: "${clip.title}"`);
            console.log(`   Time: ${clip.start}s - ${clip.end}s (${(clip.end - clip.start).toFixed(1)}s duration)`);
            console.log(`   Score: ${clip.virality_score}/100`);
            console.log(`   Reason: ${clip.reason}`);
            console.log(`   Filename: ${clip.filename}`);
        });

        console.log('\n✅ Clip selection complete!');

    } catch (error: any) {
        console.error('\n❌ Failed:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

main();
