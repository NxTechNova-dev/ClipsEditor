import { z } from 'zod';

const FAL_KEY = process.env.FAL_KEY;

type FalModel = 'fal-ai/fast-sdxl' | 'fal-ai/flux/schnell' | 'fal-ai/fast-whisper';

interface FalOptions {
    model: FalModel | string;
    input: Record<string, any>;
    webhookUrl?: string; // Optional webhook for async results
    apiKey?: string; // Optional override key
    skipPolling?: boolean; // If true, returns request_id immediately
}

/**
 * Basic client for Fal.ai using native fetch to avoid dependencies.
 * Handles queueing and polling for result.
 */
export async function runFalModel(options: FalOptions) {
    const key = options.apiKey || FAL_KEY;

    if (!key) {
        throw new Error("Missing FAL_KEY in environment variables and no override provided.");
    }

    // 1. Submit Request
    console.log(`[Fal.ai] Submitting job to ${options.model}...`);
    const response = await fetch(`https://queue.fal.run/${options.model}`, {
        method: "POST",
        headers: {
            "Authorization": `Key ${key}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(options.input),
    });

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`Fal.ai Error: ${response.status} ${err}`);
    }

    const data = await response.json();
    const requestId = data.request_id;

    // If result is immediate (rare for queue), return
    if (data.images || data.text) return data;

    // If async requested, return job info
    if (options.skipPolling) {
        return {
            request_id: requestId,
            status_url: `https://queue.fal.run/${options.model}/requests/${requestId}/status`,
            status: 'QUEUED'
        };
    }

    // 2. Poll for status
    const statusUrl = `https://queue.fal.run/${options.model}/requests/${requestId}/status`;
    console.log(`[Fal.ai] Job ${requestId} queued. Polling...`);

    let attempts = 0;
    const maxAttempts = 60; // 1 minute timeout

    while (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        const statusRes = await fetch(statusUrl, {
            headers: { "Authorization": `Key ${key}` }
        });

        if (!statusRes.ok) continue; // Retry on network blip

        const statusData = await statusRes.json();

        if (statusData.status === 'COMPLETED') {
            // 3. Get Result
            const resultUrl = `https://queue.fal.run/${options.model}/requests/${requestId}/status`;
            // Wait, status url often needs check, result is usually separate? 
            // Fal queue docs: result is at /requests/{id}. 
            // My previous code had /requests/{id} for result. Let's fix.
            const resultUri = `https://queue.fal.run/${options.model}/requests/${requestId}`;
            const finalRes = await fetch(resultUri, {
                headers: { "Authorization": `Key ${key}` }
            });
            return await finalRes.json();
        }

        if (statusData.status === 'FAILED') {
            throw new Error(`Fal.ai Job Failed: ${statusData.error}`);
        }

        attempts++;
    }

    throw new Error("Fal.ai Timeout");
}

export const fal = {
    // Helper for text-to-image
    generateImage: async (prompt: string, model = 'fal-ai/flux/schnell', apiKey?: string) => {
        return runFalModel({
            model,
            input: { prompt, image_size: "landscape_16_9" },
            apiKey
        });
    },

    // Helper for audio transcription
    transcribe: async (audioUrl: string, apiKey?: string, skipPolling = false) => {
        return runFalModel({
            model: 'fal-ai/fast-whisper',
            input: { audio_url: audioUrl },
            apiKey,
            skipPolling
        });
    }
};
