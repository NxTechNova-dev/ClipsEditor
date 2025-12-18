
import Replicate from "replicate";
import fs from "fs/promises";
import path from "path";

const token = "r8_apA3BXkvpKrKGLe5DrlBFfnTqPMNBIV3FwzrY";
const filePath = path.resolve("testing-assets/aimod.mp4");
const outputPath = path.resolve("testing-assets/aimod.json");

async function run() {
    console.log(`Reading file from ${filePath}...`);

    const fileBuffer = await fs.readFile(filePath);

    const b64 = fileBuffer.toString('base64');
    const mime = "video/mp4";
    const dataUri = `data:${mime};base64,${b64}`;

    const replicate = new Replicate({ auth: token });

    console.log("Starting transcription job on Replicate (WhisperX)...");

    try {
        const input = {
            audio_file: dataUri, // Changed from 'audio' to 'audio_file'
            batch_size: 64,
            align_output: true
        };

        const prediction = await replicate.predictions.create({
            version: "1395a1d7aa48a01094887250475f384d4bae08fd0616f9c405bb81d4174597ea",
            input: input
        });

        console.log(`Job created: ${prediction.id}. Status: ${prediction.status}`);

        let result = prediction;
        while (result.status !== 'succeeded' && result.status !== 'failed' && result.status !== 'canceled') {
            await new Promise(r => setTimeout(r, 2000));
            result = await replicate.predictions.get(result.id);
            process.stdout.write(`Status: ${result.status}\r`);
        }
        console.log(`\nFinal Status: ${result.status}`);

        if (result.status === 'succeeded' && result.output) {
            console.log(`Writing output to ${outputPath}...`);
            await fs.writeFile(outputPath, JSON.stringify(result.output, null, 2));
            console.log("Done!");
        } else {
            console.error("Job failed or no output:", result.error);
        }

    } catch (e) {
        console.error("Error:", e);
    }
}

run();
