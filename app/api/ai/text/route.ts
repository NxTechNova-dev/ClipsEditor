
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import Replicate from 'replicate';

export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        // Optional: Enforce auth
        if (!session?.user?.id) {
            // return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { prompt, systemPrompt, maxTokens } = await request.json();

        if (!prompt) {
            return NextResponse.json({ error: 'Missing prompt' }, { status: 400 });
        }

        // --- PIPELINE-BASED PROVIDER RESOLUTION ---
        let providerId: string | null = null;
        let modelId: string | null = null;
        let apiKey: string | null = null;

        // Try to get TEXT_GENERATION pipeline config
        const pipeline = await prisma.featurePipeline.findUnique({
            where: { featureKey: 'TEXT_GENERATION' }
        });

        if (pipeline?.config && typeof pipeline.config === 'object') {
            const config = pipeline.config as any;
            const textStep = config.steps?.find((s: any) => s.id === 'text_generation');
            if (textStep?.config) {
                providerId = textStep.config.providerId;
                modelId = textStep.config.modelId;
            }
        }

        // Fallback to app settings default text model
        if (!modelId || modelId === 'default' || providerId === 'SYSTEM_DEFAULT') {
            const appSettings = await prisma.appSettings.findFirst();
            if (appSettings?.defaultTextModel) {
                modelId = appSettings.defaultTextModel;
                // Find provider for this model
                const providers = await prisma.aiProvider.findMany();
                const provider = providers.find(p =>
                    Array.isArray(p.models) && (p.models as any[]).some((m: any) => m.id === modelId || m === modelId)
                );
                if (provider) {
                    providerId = provider.id;
                    apiKey = provider.apiKey;
                }
            }
        }

        // Get provider API key if we have providerId but no key yet
        if (providerId && !apiKey) {
            const provider = await prisma.aiProvider.findUnique({ where: { id: providerId } });
            if (provider) {
                apiKey = provider.apiKey;
                const providerSlug = provider.slug?.toLowerCase() || '';

                // Determine provider type from slug
                if (providerSlug.includes('replicate')) {
                    return await executeReplicateText(modelId, prompt, systemPrompt, maxTokens, apiKey);
                } else if (providerSlug.includes('openrouter')) {
                    return await executeOpenRouterText(modelId, prompt, systemPrompt, maxTokens, apiKey);
                }
            }
        }

        // --- FALLBACK: Try Replicate with env token ---
        const replicateToken = process.env.REPLICATE_API_TOKEN;
        if (replicateToken) {
            console.log("[AI Text] Using Replicate fallback");
            return await executeReplicateText(
                modelId || 'meta/llama-2-70b-chat',
                prompt,
                systemPrompt,
                maxTokens,
                replicateToken
            );
        }

        // --- SECOND FALLBACK: OpenRouter ---
        const openRouterKey = process.env.OPENROUTER_API_KEY;
        if (openRouterKey) {
            console.log("[AI Text] Using OpenRouter fallback");
            return await executeOpenRouterText(
                modelId || 'meta-llama/llama-3-8b-instruct:free',
                prompt,
                systemPrompt,
                maxTokens,
                openRouterKey
            );
        }

        // No providers available
        return NextResponse.json({
            error: "No AI provider configured. Please set up Replicate or OpenRouter in Admin Panel > AI Providers."
        }, { status: 500 });

    } catch (error: any) {
        console.error("AI Text Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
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

    const replicate = new Replicate({ auth: token });

    // Default to a good LLM model
    const model = modelId || 'meta/llama-2-70b-chat';

    console.log(`[AI Text] Calling Replicate: ${model}`);

    try {
        const output = await replicate.run(model as `${string}/${string}`, {
            input: {
                prompt: prompt,
                system_prompt: systemPrompt || "You are a helpful creative assistant.",
                max_new_tokens: maxTokens || 500
            }
        });

        // Replicate returns array of strings for text models
        const text = Array.isArray(output) ? output.join('') : String(output);

        return NextResponse.json({ text });
    } catch (e: any) {
        console.error("[Replicate] Error:", e);
        throw new Error(`Replicate Error: ${e.message}`);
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

    const model = modelId || 'meta-llama/llama-3-8b-instruct:free';

    console.log(`[AI Text] Calling OpenRouter: ${model}`);

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${key}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model: model,
            messages: [
                { role: "system", content: systemPrompt || "You are a helpful creative assistant." },
                { role: "user", content: prompt }
            ],
            max_tokens: maxTokens || 500
        })
    });

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`OpenRouter Error: ${err}`);
    }

    const data = await response.json();
    const text = data.choices[0]?.message?.content || "";

    return NextResponse.json({ text });
}
