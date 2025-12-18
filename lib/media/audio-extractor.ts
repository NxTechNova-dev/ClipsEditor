
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { v4 as uuidv4 } from 'uuid';

export async function extractAudioFromBuffer(videoBuffer: Buffer): Promise<Buffer> {
    const tempDir = os.tmpdir();
    const inputPath = path.join(tempDir, `input-${uuidv4()}.mp4`);
    const outputPath = path.join(tempDir, `output-${uuidv4()}.mp3`);

    console.log(`[Audio Extractor] Writing temp file: ${inputPath}`);
    await fs.promises.writeFile(inputPath, videoBuffer);

    return new Promise((resolve, reject) => {
        console.log('[Audio Extractor] Spawning FFmpeg...');
        const ffmpeg = spawn('ffmpeg', [
            '-i', inputPath,
            '-vn', // No video
            '-acodec', 'libmp3lame',
            '-q:a', '4', // Standard quality (V4 is ~165kbps, good balance)
            '-y', // Overwrite
            outputPath
        ]);

        let stderr = '';
        ffmpeg.stderr.on('data', (data) => {
            stderr += data.toString();
        });

        ffmpeg.on('close', async (code) => {
            console.log(`[Audio Extractor] FFmpeg finished with code ${code}`);
            if (code === 0) {
                try {
                    const audioBuffer = await fs.promises.readFile(outputPath);
                    resolve(audioBuffer);
                } catch (err) {
                    reject(err);
                }
            } else {
                console.error('[Audio Extractor] FFmpeg Error Log:', stderr);
                reject(new Error(`FFmpeg exited with code ${code}`));
            }

            // Cleanup
            await fs.promises.unlink(inputPath).catch(() => { });
            await fs.promises.unlink(outputPath).catch(() => { });
        });

        ffmpeg.on('error', (err) => {
            console.error('[Audio Extractor] Spawn Error:', err);
            reject(err);
        });
    });
}
