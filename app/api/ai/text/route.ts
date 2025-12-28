
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        // Optional auth check disabled for now

        const { prompt, systemPrompt, maxTokens } = await request.json();

        if (!prompt) {
            return NextResponse.json({ error: 'Missing prompt' }, { status: 400 });
        }

        // --- PIPELINE-BASED PROVIDER RESOLUTION ---
        let providerId: string | null = null;
        let modelId: string | null = null;
        let apiKey: string | null = null;
        let providerSlug: string = '';

        // 1. Try VIDEO_AD or TEXT_GENERATION pipeline config
        const pipelines = await prisma.featurePipeline.findMany({
            where: {
                OR: [
                    { featureKey: 'VIDEO_AD' },
                    { featureKey: 'TEXT_GENERATION' }
                ]
            }
        });

        for (const pipeline of pipelines) {
            if (pipeline?.config && typeof pipeline.config === 'object') {
                const config = pipeline.config as any;
                const stepIds = ['script_generation', 'text_generation'];
                const textStep = config.steps?.find((s: any) => stepIds.includes(s.id));
                if (textStep?.config && textStep.config.modelId && textStep.config.modelId !== 'SYSTEM_DEFAULT') {
                    providerId = textStep.config.providerId;
                    modelId = textStep.config.modelId;
                    console.log(`[AI Text] Found pipeline config: provider=${providerId}, model=${modelId}`);
                    break;
                }
            }
        }

        // 2. Fallback to app settings default text model
        if (!modelId || modelId === 'default' || modelId === 'SYSTEM_DEFAULT') {
            const appSettings = await prisma.appSettings.findFirst();
            if (appSettings?.defaultTextModel) {
                modelId = appSettings.defaultTextModel;
                console.log(`[AI Text] Using defaultTextModel: ${modelId}`);

                // Find provider for this model
                const providers = await prisma.aiProvider.findMany();
                for (const provider of providers) {
                    if (Array.isArray(provider.models)) {
                        const hasModel = (provider.models as any[]).some((m: any) =>
                            (typeof m === 'string' && m === modelId) ||
                            (typeof m === 'object' && m.id === modelId)
                        );
                        if (hasModel) {
                            providerId = provider.id;
                            apiKey = provider.apiKey;
                            providerSlug = provider.slug?.toLowerCase() || '';
                            break;
                        }
                    }
                }
            }
        }

        // 3. Get provider details if we have providerId
        if (providerId && !providerSlug) {
            const provider = await prisma.aiProvider.findUnique({ where: { id: providerId } });
            if (provider) {
                apiKey = provider.apiKey;
                providerSlug = provider.slug?.toLowerCase() || '';
            }
        }

        console.log(`[AI Text] Resolved: provider=${providerSlug}, model=${modelId}, hasKey=${!!apiKey}`);

        // --- EXECUTE BASED ON PROVIDER ---

        // OpenRouter (preferred for text generation)
        if ((providerSlug.includes('openrouter') || modelId?.includes('/')) && (apiKey || process.env.OPENROUTER_API_KEY)) {
            const key = apiKey && apiKey !== 'configured-in-env' ? apiKey : process.env.OPENROUTER_API_KEY;
            if (key) {
                return await executeOpenRouterText(modelId, prompt, systemPrompt, maxTokens, key);
            }
        }

        // --- ENV FALLBACKS ---

        // OpenRouter fallback (GPT4-free is great for scripts)
        if (process.env.OPENROUTER_API_KEY) {
            console.log("[AI Text] Using OpenRouter env fallback");
            return await executeOpenRouterText(
                'openai/gpt-4o-mini',  // Fast and good for scripts
                prompt,
                systemPrompt,
                maxTokens,
                process.env.OPENROUTER_API_KEY
            );
        }

        // Google Gemini fallback
        if (process.env.GOOGLE_GENERATIVE_AI_KEY) {
            console.log("[AI Text] Using Google Gemini fallback");
            return await executeGoogleText(prompt, systemPrompt, process.env.GOOGLE_GENERATIVE_AI_KEY);
        }

        // Replicate fallback (slowest, use as last resort)
        if (process.env.REPLICATE_API_TOKEN) {
            console.log("[AI Text] Using Replicate env fallback");
            return await executeReplicateText(
                'meta/meta-llama-3-8b-instruct',
                prompt,
                systemPrompt,
                maxTokens,
                process.env.REPLICATE_API_TOKEN
            );
        }

        // No providers available
        return NextResponse.json({
            error: "No AI provider configured. Please set up OpenRouter API key in environment or Admin Panel > AI Providers."
        }, { status: 500 });

    } catch (error: any) {
        console.error("AI Text Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

async function executeOpenRouterText(
    modelId: string | null,
    prompt: string,
    systemPrompt?: string,
    maxTokens?: number,
    apiKey?: string | null
): Promise<NextResponse> {
    const key = apiKey && apiKey !== 'configured-in-env' ? apiKey : process.env.OPENROUTER_API_KEY;

    if (!key) {
        throw new Error("Missing OpenRouter API Key");
    }

    const model = modelId || 'openai/gpt-4o-mini';

    console.log(`[AI Text] Calling OpenRouter: ${model}`);

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${key}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://www.editur.ai",
            "X-Title": "Editur AI"
        },
        body: JSON.stringify({
            model: model,
            messages: [
                { role: "system", content: systemPrompt || "You are a helpful creative assistant." },
                { role: "user", content: prompt }
            ],
            max_tokens: maxTokens || 1000
        })
    });

    if (!response.ok) {
        const err = await response.text();
        console.error(`[OpenRouter] Error ${response.status}:`, err);
        throw new Error(`OpenRouter Error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";

    console.log(`[AI Text] OpenRouter success, ${text.length} chars`);
    return NextResponse.json({ text });
}

async function executeGoogleText(
    prompt: string,
    systemPrompt?: string,
    apiKey?: string | null
): Promise<NextResponse> {
    if (!apiKey) {
        throw new Error("Missing Google API Key");
    }

    console.log(`[AI Text] Calling Google Gemini`);

    const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;

    const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [{ parts: [{ text: fullPrompt }] }]
            })
        }
    );

    if (!response.ok) {
        throw new Error(`Google API Error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

    console.log(`[AI Text] Google Gemini success, ${text.length} chars`);
    return NextResponse.json({ text });
}

async function executeReplicateText(
    modelId: string | null,
    prompt: string,
    systemPrompt?: string,
    maxTokens?: number,
    apiKey?: string | null
): Promise<NextResponse> {
    const token = apiKey && apiKey !== 'configured-in-env' ? apiKey : process.env.REPLICATE_API_TOKEN;

    if (!token) {
        throw new Error("Missing Replicate API Token");
    }

    const model = modelId || 'meta/meta-llama-3-8b-instruct';

    console.log(`[AI Text] Calling Replicate: ${model}`);

    const response = await fetch("https://api.replicate.com/v1/predictions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
            "Prefer": "wait"
        },
        body: JSON.stringify({
            model: model,
            input: {
                prompt: prompt,
                system_prompt: systemPrompt || "You are a helpful creative assistant.",
                max_new_tokens: maxTokens || 500
            }
        })
    });

    if (!response.ok) {
        const err = await response.text();
        console.error(`[Replicate] Error:`, err);
        throw new Error(`Replicate Error: ${response.status}`);
    }

    const data = await response.json();
    // Replicate returns array of strings for text models
    const output = data.output;
    const text = Array.isArray(output) ? output.join('') : String(output || '');

    console.log(`[AI Text] Replicate success, ${text.length} chars`);
    return NextResponse.json({ text });
}
