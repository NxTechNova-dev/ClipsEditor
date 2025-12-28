"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * Generate UGC script using pipeline-configured AI providers
 * Uses: 1) Pipeline config 2) defaultTextModel from AppSettings 3) Env fallbacks
 */
export async function generateUGCScript(product: string, benefit: string, pattern: string) {
    try {
        const session = await auth();
        if (!session?.user) {
            return { success: false, error: "Unauthorized" };
        }

        // Build style prompt based on pattern
        let stylePrompt = "";
        switch (pattern) {
            case 'review': stylePrompt = "casual review, talking directly to camera, friendly"; break;
            case 'pov': stylePrompt = "POV style, relatable, 'you need to see this'"; break;
            case 'problem': stylePrompt = "problem/solution format, dramatic hook, urgent solution"; break;
            case 'list': stylePrompt = "listicle format, '3 reasons why', fast paced"; break;
            case 'podcast': stylePrompt = "podcast clip style, conversational, 'deep dive' vibe"; break;
            case 'car': stylePrompt = "casual car vlog, candid, unfiltered thoughts"; break;
            default: stylePrompt = "engaging social media video script";
        }

        const prompt = `Write a short, engaging 15-30 second UGC video script for TikTok/Reels.
Product: "${product}"
Key Benefit: "${benefit}"
Style/Format: ${stylePrompt}

Return ONLY the spoken script text. Do not include scene directions, timestamps, or "Script:" labels. Just the sentences the creator should say. Keep it natural and punchy.`;

        // --- PIPELINE-BASED PROVIDER RESOLUTION ---
        let providerId: string | null = null;
        let modelId: string | null = null;
        let apiKey: string | null = null;

        // 1. Try to get UGC_AD or TEXT_GENERATION pipeline config
        const pipeline = await prisma.featurePipeline.findFirst({
            where: {
                OR: [
                    { featureKey: 'UGC_AD' },
                    { featureKey: 'TEXT_GENERATION' }
                ]
            }
        });

        if (pipeline?.config && typeof pipeline.config === 'object') {
            const config = pipeline.config as any;
            const textStep = config.steps?.find((s: any) =>
                s.id === 'script_generation' || s.id === 'text_generation'
            );
            if (textStep?.config) {
                providerId = textStep.config.providerId;
                modelId = textStep.config.modelId;
            }
        }

        // 2. Fallback to app settings defaultTextModel
        if (!modelId || modelId === 'default' || modelId === 'SYSTEM_DEFAULT') {
            const appSettings = await prisma.appSettings.findFirst();
            if (appSettings?.defaultTextModel) {
                modelId = appSettings.defaultTextModel;
                console.log(`[Script] Using defaultTextModel: ${modelId}`);

                // Find provider for this model
                const providers = await prisma.aiProvider.findMany();
                const provider = providers.find(p =>
                    Array.isArray(p.models) && (p.models as any[]).some((m: any) =>
                        (typeof m === 'string' && m === modelId) ||
                        (typeof m === 'object' && m.id === modelId)
                    )
                );
                if (provider) {
                    providerId = provider.id;
                    apiKey = provider.apiKey;
                }
            }
        }

        // 3. Get provider API key if we have providerId but no key yet
        if (providerId && !apiKey) {
            const provider = await prisma.aiProvider.findUnique({ where: { id: providerId } });
            if (provider) {
                apiKey = provider.apiKey;
            }
        }

        // --- EXECUTE BASED ON PROVIDER ---
        let script: string | null = null;

        // Determine provider type from model ID or provider slug
        const providerSlug = providerId ? (await prisma.aiProvider.findUnique({ where: { id: providerId } }))?.slug?.toLowerCase() || '' : '';

        // OpenRouter
        if ((providerSlug.includes('openrouter') || modelId?.includes('/')) && (apiKey || process.env.OPENROUTER_API_KEY)) {
            const key = apiKey && apiKey !== 'configured-in-env' ? apiKey : process.env.OPENROUTER_API_KEY;
            if (key) {
                script = await executeOpenRouter(modelId || 'anthropic/claude-3-haiku', prompt, key);
            }
        }

        // Replicate
        if (!script && (providerSlug.includes('replicate') || modelId?.includes('meta/')) && (apiKey || process.env.REPLICATE_API_TOKEN)) {
            const key = apiKey && apiKey !== 'configured-in-env' ? apiKey : process.env.REPLICATE_API_TOKEN;
            if (key) {
                script = await executeReplicate(modelId || 'meta/llama-2-70b-chat', prompt, key);
            }
        }

        // Google
        if (!script && (providerSlug.includes('google') || modelId?.includes('gemini')) && process.env.GOOGLE_GENERATIVE_AI_KEY) {
            script = await executeGoogle(prompt, process.env.GOOGLE_GENERATIVE_AI_KEY);
        }

        // --- ENV FALLBACKS ---
        if (!script && process.env.OPENROUTER_API_KEY) {
            console.log("[Script] Using OpenRouter env fallback");
            script = await executeOpenRouter('anthropic/claude-3-haiku', prompt, process.env.OPENROUTER_API_KEY);
        }

        if (!script && process.env.REPLICATE_API_TOKEN) {
            console.log("[Script] Using Replicate env fallback");
            script = await executeReplicate('meta/llama-2-70b-chat', prompt, process.env.REPLICATE_API_TOKEN);
        }

        if (!script && process.env.GOOGLE_GENERATIVE_AI_KEY) {
            console.log("[Script] Using Google env fallback");
            script = await executeGoogle(prompt, process.env.GOOGLE_GENERATIVE_AI_KEY);
        }

        if (!script) {
            return {
                success: false,
                error: "No AI provider configured. Please set defaultTextModel in Admin Panel > AI Defaults, or configure OPENROUTER_API_KEY / REPLICATE_API_TOKEN in environment."
            };
        }

        return { success: true, script: script.replace(/^["']|["']$/g, '').trim() };

    } catch (error: any) {
        console.error("Script generation failed:", error);
        return { success: false, error: error.message || "Failed to generate script" };
    }
}

// --- Provider Execution Functions ---

async function executeOpenRouter(modelId: string, prompt: string, apiKey: string): Promise<string | null> {
    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: modelId,
                messages: [{ role: "user", content: prompt }],
                max_tokens: 500
            })
        });

        if (response.ok) {
            const data = await response.json();
            console.log("[Script] Generated via OpenRouter:", modelId);
            return data.choices?.[0]?.message?.content?.trim() || null;
        }
        console.warn("[Script] OpenRouter error:", response.status);
        return null;
    } catch (e) {
        console.warn("[Script] OpenRouter failed:", e);
        return null;
    }
}

async function executeReplicate(modelId: string, prompt: string, apiKey: string): Promise<string | null> {
    try {
        // Use raw API for Replicate text models
        const response = await fetch("https://api.replicate.com/v1/predictions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "Prefer": "wait"
            },
            body: JSON.stringify({
                version: modelId.includes(':') ? modelId.split(':')[1] : undefined,
                model: modelId.includes(':') ? undefined : modelId,
                input: {
                    prompt: prompt,
                    max_new_tokens: 500
                }
            })
        });

        if (response.ok) {
            const data = await response.json();
            console.log("[Script] Generated via Replicate:", modelId);
            // Replicate text models usually return array of strings
            const output = data.output;
            if (Array.isArray(output)) return output.join('').trim();
            if (typeof output === 'string') return output.trim();
            return null;
        }
        console.warn("[Script] Replicate error:", response.status);
        return null;
    } catch (e) {
        console.warn("[Script] Replicate failed:", e);
        return null;
    }
}

async function executeGoogle(prompt: string, apiKey: string): Promise<string | null> {
    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }]
                })
            }
        );

        if (response.ok) {
            const data = await response.json();
            console.log("[Script] Generated via Google Gemini");
            return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
        }
        console.warn("[Script] Google error:", response.status);
        return null;
    } catch (e) {
        console.warn("[Script] Google failed:", e);
        return null;
    }
}
