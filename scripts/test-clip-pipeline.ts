/**
 * Test Script: Transcription + Clip Selection Pipeline
 * 
 * Usage: npx ts-node scripts/test-clip-pipeline.ts
 * 
 * This script:
 * 1. Uploads the video to get a public URL
 * 2. Transcribes it using Fal.ai WhisperX (word-level timestamps)
 * 3. Uses Replicate openai/gpt-5 to identify 3 viral clip segments
 */

import Replicate from 'replicate';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

import 'dotenv/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VIDEO_PATH = path.join(__dirname, '../testing-assets/skills5.mp4');
const OUTPUT_DIR = path.join(__dirname, '../testing-assets');

// ============= CONFIGURATION =============
const FAL_KEY = process.env.FAL_KEY;
const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN;
const TEXT_MODEL = 'openai/gpt-5'; // The model you want to test

// ============= HELPERS =============

async function uploadToFal(filePath: string): Promise<string> {
    console.log('[1/4] Uploading video to Fal.ai storage...');

    if (!FAL_KEY) throw new Error('Missing FAL_KEY');

    const fileBuffer = fs.readFileSync(filePath);
    const fileName = path.basename(filePath);
    const fileSize = fileBuffer.length;

    console.log(`   File: ${fileName} (${(fileSize / 1024 / 1024).toFixed(1)} MB)`);

    // Step 1: Request a signed upload URL from Fal.ai storage
    const initResponse = await fetch('https://rest.alpha.fal.ai/storage/upload/initiate', {
        method: 'POST',
        headers: {
            'Authorization': `Key ${FAL_KEY}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            file_name: fileName,
            content_type: 'video/mp4',
        }),
    });

    if (!initResponse.ok) {
        const error = await initResponse.text();
        throw new Error(`Upload initiate failed: ${initResponse.status} ${error}`);
    }

    const initData = await initResponse.json();
    const uploadUrl = initData.upload_url;
    const fileUrl = initData.file_url;

    console.log('   Got signed URL, uploading...');

    // Step 2: Upload file to the signed URL
    const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
            'Content-Type': 'video/mp4',
            'Content-Length': String(fileSize),
        },
        body: new Uint8Array(fileBuffer),
    });

    if (!uploadResponse.ok) {
        const error = await uploadResponse.text();
        throw new Error(`Upload to storage failed: ${uploadResponse.status} ${error}`);
    }

    console.log('   ✅ Video uploaded:', fileUrl);
    return fileUrl;
}

async function transcribeWithFal(audioUrl: string): Promise<any> {
    console.log('[2/4] Transcribing with Fal.ai WhisperX...');

    if (!FAL_KEY) throw new Error('Missing FAL_KEY');

    // Submit job
    const submitResponse = await fetch('https://queue.fal.run/fal-ai/wizper', {
        method: 'POST',
        headers: {
            'Authorization': `Key ${FAL_KEY}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            audio_url: audioUrl,
            task: 'transcribe',
            chunk_level: 'word', // Word-level timestamps
            version: 'large-v3'
        }),
    });

    if (!submitResponse.ok) {
        const error = await submitResponse.text();
        throw new Error(`Transcription submit failed: ${submitResponse.status} ${error}`);
    }

    const submitData = await submitResponse.json();
    const requestId = submitData.request_id;
    console.log('   Job queued:', requestId);

    // Poll for completion
    const statusUrl = `https://queue.fal.run/fal-ai/wizper/requests/${requestId}/status`;
    let attempts = 0;
    const maxAttempts = 120; // 2 minutes

    while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 2000));

        const statusRes = await fetch(statusUrl, {
            headers: { 'Authorization': `Key ${FAL_KEY}` }
        });

        if (!statusRes.ok) {
            attempts++;
            continue;
        }

        const statusData = await statusRes.json();
        process.stdout.write(`\r   Status: ${statusData.status} (${attempts * 2}s)`);

        if (statusData.status === 'COMPLETED') {
            // Get result
            const resultUrl = `https://queue.fal.run/fal-ai/wizper/requests/${requestId}`;
            const resultRes = await fetch(resultUrl, {
                headers: { 'Authorization': `Key ${FAL_KEY}` }
            });
            const result = await resultRes.json();
            console.log('\n   ✅ Transcription complete!');
            return result;
        }

        if (statusData.status === 'FAILED') {
            throw new Error(`Transcription failed: ${JSON.stringify(statusData)}`);
        }

        attempts++;
    }

    throw new Error('Transcription timeout');
}

function formatTranscriptWithTimestamps(transcription: any): string {
    // Handle different response formats
    const chunks = transcription.chunks || transcription.words || [];

    if (chunks.length === 0 && transcription.text) {
        // Fallback: just use full text
        return transcription.text;
    }

    // Format with timestamps
    return chunks.map((chunk: any) => {
        const start = chunk.start || chunk.timestamp?.[0] || 0;
        const end = chunk.end || chunk.timestamp?.[1] || start;
        const text = chunk.text || chunk.word || '';
        return `[${start.toFixed(2)}-${end.toFixed(2)}] ${text}`;
    }).join('\n');
}

async function identifyClipsWithReplicate(transcript: string): Promise<any> {
    console.log('[3/4] Identifying clips with Replicate (openai/gpt-5)...');

    if (!REPLICATE_API_TOKEN) throw new Error('Missing REPLICATE_API_TOKEN');

    const replicate = new Replicate({ auth: REPLICATE_API_TOKEN });

    const systemPrompt = `You are an expert video editor specializing in viral short-form content.
Your task is to identify exactly 3 engaging clip segments from the transcript.

### Criteria:
1. Strong hook/opening
2. Self-contained and coherent
3. Duration: 15-60 seconds each
4. High emotional/informational value

### Output Format (JSON array only, no markdown):
[{
  "start": number,
  "end": number,  
  "title": "Catchy Title",
  "filename": "safe_filename",
  "reason": "Why this is engaging",
  "virality_score": number (1-100)
}]

Return EXACTLY 3 clips.`;

    const prompt = `Here is the transcript with timestamps:\n\n${transcript}`;

    console.log('   Calling model...');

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

        // Parse JSON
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
    console.log('CLIP PIPELINE TEST');
    console.log('Video:', VIDEO_PATH);
    console.log('Text Model:', TEXT_MODEL);
    console.log('='.repeat(60));
    console.log('');

    try {
        // Step 1: Upload video
        const videoUrl = await uploadToFal(VIDEO_PATH);

        // Step 2: Transcribe
        const transcription = await transcribeWithFal(videoUrl);

        // Save raw transcription
        const transcriptPath = path.join(OUTPUT_DIR, 'skills5_transcript.json');
        fs.writeFileSync(transcriptPath, JSON.stringify(transcription, null, 2));
        console.log('   📄 Saved:', transcriptPath);

        // Step 3: Format transcript
        const formattedTranscript = formatTranscriptWithTimestamps(transcription);
        console.log('');
        console.log('   Transcript preview (first 500 chars):');
        console.log('   ' + formattedTranscript.slice(0, 500).replace(/\n/g, '\n   '));
        console.log('');

        // Step 4: Identify clips
        const clips = await identifyClipsWithReplicate(formattedTranscript);

        // Save clips
        const clipsPath = path.join(OUTPUT_DIR, 'skills5_clips.json');
        fs.writeFileSync(clipsPath, JSON.stringify(clips, null, 2));
        console.log('[4/4] 📄 Saved clips:', clipsPath);

        // Display results
        console.log('');
        console.log('='.repeat(60));
        console.log('IDENTIFIED CLIPS:');
        console.log('='.repeat(60));

        clips.forEach((clip: any, i: number) => {
            console.log(`\nClip ${i + 1}: "${clip.title}"`);
            console.log(`  Time: ${clip.start}s - ${clip.end}s (${(clip.end - clip.start).toFixed(1)}s duration)`);
            console.log(`  Score: ${clip.virality_score}/100`);
            console.log(`  Reason: ${clip.reason}`);
        });

        console.log('\n✅ Pipeline complete!');

    } catch (error: any) {
        console.error('\n❌ Pipeline failed:', error.message);
        process.exit(1);
    }
}

main();
