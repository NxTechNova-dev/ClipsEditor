
import { prisma } from '@/lib/prisma';
import { fal } from '@/lib/ai/fal';
import Replicate from "replicate";

interface PipelineInput {
    text?: string;
    transcript?: string;
    audioUrl?: string;
    imageUrl?: string;
    videoUrl?: string;
    [key: string]: any;
}

/**
 * Executes a pipeline step based on configuration.
 */
export async function executePipelineStep(featureKey: string, stepId: string, input: PipelineInput) {
    console.log(`[Pipeline] Executing ${featureKey} -> ${stepId}`);

    // 1. Fetch Config
    const pipeline = await prisma.featurePipeline.findUnique({
        where: { featureKey }
    });

    if (!pipeline || !pipeline.config) {
        throw new Error(`Pipeline ${featureKey} not configured.`);
    }

    // @ts-ignore
    const step = pipeline.config.steps.find((s: any) => s.id === stepId);
    if (!step) {
        throw new Error(`Step ${stepId} not found in pipeline ${featureKey}.`);
    }

    // 2. Route Execution
    if (step.source === 'EXTERNAL_API') {
        let { providerId, modelId } = step.config;

        if (stepId === 'clip_selection' || stepId === 'script_generation') {
            const appSettings = await prisma.appSettings.findFirst();
            if (appSettings?.defaultTextModel) {
                // ... (keep text model override logic if we decide to keep it later, but user wanted it removed for clip_selection pipeline config)
                // Wait, for CLIP SELECTION user specifically asked to RESPECT pipeline.
                // But for TRANSCRIPTION, the user said "add default transcription model... to be sure everything works".
                // So we should only apply this to TRANSCRIPTION steps.
            }
        }

        // Transcription Model Override (Global Default)
        if (stepId === 'transcription' || stepId === 'audio_transcription') {
            const appSettings = await prisma.appSettings.findFirst();
            if (appSettings?.defaultTranscriptionModel) {
                console.log(`[Pipeline] Using Global Default Transcription Model: ${appSettings.defaultTranscriptionModel}`);
                modelId = appSettings.defaultTranscriptionModel;

                // Auto-detect provider
                if (modelId.startsWith('replicate/') || modelId.startsWith('victor-upmeet/')) {
                    // Ensure providerId is set to Replicate
                    const replicateProvider = await prisma.aiProvider.findFirst({
                        where: { slug: { contains: 'replicate' } } // loose match
                    });
                    if (replicateProvider) providerId = replicateProvider.id;
                }
            }
        }


        // Fetch Provider Details for API Key and Type
        const provider = await prisma.aiProvider.findUnique({
            where: { id: providerId }
        });

        const providerSlug = provider?.slug?.toLowerCase() || '';
        const providerIdUpper = providerId?.toUpperCase() || '';
        let apiKey = provider?.apiKey;

        if (apiKey === 'configured-in-env') {
            apiKey = undefined;
        }

        if (providerSlug.includes('fal') || providerIdUpper === 'FAL_AI' || providerIdUpper === 'FAL-AI') {
            return executeFalStep(stepId, modelId, input, apiKey);
        }

        if (providerSlug.includes('replicate') || providerIdUpper === 'REPLICATE') {
            // Use token from provider config or env
            let token = apiKey;
            if (!token || token === 'configured-in-env') {
                token = process.env.REPLICATE_API_TOKEN;
            }

            if (!token) {
                console.error("[Replicate] No API Token found in Database or Environment!");
                throw new Error("Missing Replicate API Token. Please configure it in Settings > AI Providers.");
            }

            const replicate = new Replicate({ auth: token });

            // Special Handler for WhisperX (Replicate)
            if (modelId.includes('whisperx')) {
                console.log("[Replicate] Starting WhisperX job...", modelId);
                // Extract version ID if present "author/name:version"
                const version = modelId.split(':')[1] || "1395a1d7aa48a01094887250475f384d4bae08fd0616f9c405bb81d4174597ea";

                // Detect Webhook URL
                const webhookUrl = process.env.REPLICATE_WEBHOOK_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}/api/webhooks/replicate` : undefined);

                const predictionParams: any = {
                    version: version,
                    input: {
                        audio_file: input.audioUrl,
                        batch_size: 64,
                        align_output: true, // Vital for word timestamps
                        debug: false
                    }
                };

                // Only attach webhook if it exists to avoid 422 error
                if (webhookUrl) {
                    predictionParams.webhook = webhookUrl;
                    predictionParams.webhook_events_filter = ['start', 'completed'];
                }

                const prediction = await replicate.predictions.create(predictionParams);

                return {
                    request_id: prediction.id,
                    status_url: prediction.urls.get,
                    status: 'QUEUED',
                    provider: 'REPLICATE'
                };
            }

            // Standard Replicate (Fallback for LLM/Other)
            console.log("[Replicate] Starting Standard job...", modelId);

            const prompt = input.transcript || input.text || "";
            // Construct System Prompt for Clip Selection if applicable
            let systemPrompt = "";
            if (stepId === 'clip_selection') {
                const minDur = input.minDuration || 15;
                const maxDur = input.maxDuration || 60;
                systemPrompt = `You are an expert video editor. Extract viral clips (${minDur}-${maxDur}s) from the transcript.
CRITICAL: Ensure clips start and end at complete sentence boundaries.

### 1 - Hook:
Something that grabs attention: concerning / curiosity generating line, alarming, amazing, etc.

### 2 - Highlights:
Some viral/important points ideally 4-8 words per line. It could be insights, concerning, or a curiosity generating line.

### Output Format:
Schema (JSON Array): 
[{
  "start": float, 
  "end": float, 
  "title": string, // Catchy Title With Spaces (e.g. "The Future of AI")
  "filename": string, // safe_filename_with_underscores (e.g. "the_future_of_ai")
  "hook": string, // The attention grabbing hook text
  "highlights": string, // Viral points summary (max 10 words)
  "reason": string, 
  "virality_score": int
}]`;
            }

            try {
                // If modelID does not look like owner/name:version, this might fail, but let's try generic run
                // Note: Replicate 'run' usually expects "owner/model" or "owner/model:version"
                // If the user selected "ChatGPT 5.2" in UI, we hope key maps to a real model ID in backend config.
                // Assuming modelId is valid Replicate identifier.

                // Map inputs dynamically
                const predictionInput: any = {
                    prompt: prompt,
                    system_prompt: systemPrompt
                };

                // Common params
                if (input.max_tokens) predictionInput.max_length = input.max_tokens;

                // Run and Wait (Blocking for LLM flow)
                console.log(`[Replicate] Running ${modelId} with input length ${prompt.length}...`);
                const output = await replicate.run(modelId as any, { input: predictionInput });

                // Output is usually array of strings or simple string
                const textOutput = Array.isArray(output) ? output.join('') : String(output);
                console.log("[Replicate] Output received length:", textOutput.length);

                if (stepId === 'clip_selection') {
                    try {
                        // Extract JSON
                        const jsonMatch = textOutput.match(/\[[\s\S]*\]/);
                        const jsonStr = jsonMatch ? jsonMatch[0] : textOutput;
                        let clips = JSON.parse(jsonStr);

                        // Validate and slice clips
                        if (Array.isArray(clips)) {
                            const requestedCount = input.numClips || 3;
                            console.log(`[Replicate] Generated ${clips.length} clips. Requested: ${requestedCount}. Slicing...`);
                            clips = clips.slice(0, requestedCount);
                        }

                        return { cls: "ClipSelection", clips: clips, raw: output };
                    } catch (e) {
                        console.error("Failed to parse Replicate LLM JSON", e);
                        // Fallback: return raw text?
                        return { error: "Failed to parse clips", raw: textOutput };
                    }
                }

                return { output: textOutput };

            } catch (e: any) {
                console.error("Replicate Generic Run Failed", e);
                throw new Error(`Replicate Error: ${e.message}`);
            }
        }

        if (providerSlug.includes('openrouter') || providerIdUpper === 'OPENROUTER') {
            return executeOpenRouterStep(stepId, modelId, input, apiKey);
        }

        if (providerIdUpper === 'ELEVENLABS') {
            console.warn("ElevenLabs implementation pending. Skipping...");
            return { audioUrl: "mock_audio_url_pending_key" };
        }

        throw new Error(`Provider ${providerId} not implemented in Local Runner.`);
    }

    else if (step.source === 'BUILT_IN') {
        console.log("Executing built-in logic...");
        return { status: "skipped", reason: "built-in logic not connected" };
    }

    throw new Error(`Source ${step.source} not supported.`);
}

/**
 * Routes Fal.ai specific logic based on step type.
 */
async function executeFalStep(stepId: string, modelId: string, input: PipelineInput, apiKey?: string) {
    if (stepId === 'visual_generation' || stepId.includes('image')) {
        if (!input.text) throw new Error("Missing text prompt for image generation.");
        return await fal.generateImage(input.text, modelId !== 'default' ? modelId : undefined, apiKey);
    }

    if (stepId === 'transcription' || stepId.includes('audio')) {
        if (!input.audioUrl) throw new Error("Missing audioUrl for transcription.");
        return await fal.transcribe(input.audioUrl, apiKey);
    }

    throw new Error(`Unknown Fal step type: ${stepId}`);
}

/**
 * Execute OpenRouter Logic (LLM)
 */
async function executeOpenRouterStep(stepId: string, modelId: string, input: PipelineInput, apiKey?: string) {
    const OPENROUTER_KEY = apiKey || process.env.OPENROUTER_API_KEY;
    if (!OPENROUTER_KEY) throw new Error("Missing OPENROUTER_API_KEY");

    let messages = [];

    if (stepId === 'script_generation') {
        messages = [
            { role: "system", content: "You are a specialized viral video script writer." },
            { role: "user", content: input.text || "Write a script about AI." }
        ];
    } else if (stepId === 'clip_selection') {
        const minDur = input.minDuration || 15;
        const maxDur = input.maxDuration || 60;
        const systemPrompt = `You are an expert video editor specializing in viral short-form content (TikTok, Reels, Shorts). 
Your goal is to extract the most engaging segments from the provided transcript.

### Criteria for Viral Clips:
1. **Hook**: Must have a strong opening line.
2. **Coherence**: The clip must stand alone and make sense.
3. **Value**: High emotional impact, informational value, or humor.
4. **Duration**: Strictly between ${minDur} and ${maxDur} seconds.

### Output Format:
You MUST respond with a raw JSON array of objects (no markdown, no backticks).
Schema:
[{
  "start": number, // start time in seconds (float)
  "end": number,   // end time in seconds (float)
  "title": string, // Catchy Title With Spaces (e.g. "Mind Blowing Fact")
  "filename": string, // safe_filename_with_underscores (e.g. "mind_blowing_fact")
  "hook": string, // Something that grabs attention (concerning/curiosity/alarming)
  "highlights": string, // Viral/important points (4-8 words)
  "reason": string, // Why this is viral
  "virality_score": number // 1-100
}]

Return at least 3 clips if possible.`;

        messages = [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Here is the transcript with timestamps:\n${input.transcript || input.text}` }
        ];
    } else {
        messages = [{ role: "user", content: input.text || "Hello" }];
    }

    console.log(`[OpenRouter] Call to ${modelId}...`);
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${OPENROUTER_KEY}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: modelId,
            messages: messages
        })
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`OpenRouter Error: ${error}`);
    }

    const data = await response.json();

    if (stepId === 'clip_selection') {
        try {
            const content = data.choices[0]?.message?.content || "[]";
            const cleanContent = content.replace(/```json/g, '').replace(/```/g, '').trim();
            console.log(`[OpenRouter] Raw LLM Response:`, cleanContent.substring(0, 500) + "...");

            let clips = JSON.parse(cleanContent);

            // Validate and slice clips
            if (Array.isArray(clips)) {
                const requestedCount = input.numClips || 3;
                console.log(`[OpenRouter] Generated ${clips.length} clips. Requested: ${requestedCount}. Slicing...`);
                clips = clips.slice(0, requestedCount);
            }

            return { cls: "ClipSelection", clips: clips, raw: data };
        } catch (e) {
            console.error("Failed to parse clip selection JSON", e);
            console.error("Full Response:", JSON.stringify(data, null, 2));
            return { error: "Failed to parse clips", raw: data };
        }
    }

    return data;
}
