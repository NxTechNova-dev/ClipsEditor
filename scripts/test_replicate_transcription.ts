
import Replicate from "replicate";

const token = "r8_apA3BXkvpKrKGLe5DrlBFfnTqPMNBIV3FwzrY";

async function test() {
    const replicate = new Replicate({ auth: token });

    console.log("Testing Replicate Transcription...");

    try {
        const prediction = await replicate.predictions.create({
            version: "1395a1d7aa48a01094887250475f384d4bae08fd0616f9c405bb81d4174597ea", // WhisperX
            input: {
                audio: "https://github.com/m-bain/whisperX/raw/main/tests/assets/test_audio.mp3", // Public test audio
                batch_size: 64,
                align_output: true
            }
            // webhook_events_filter REMOVED
        });
        console.log("Success:", prediction);
    } catch (e) {
        console.error("Failed:", e);
    }
}

test();
