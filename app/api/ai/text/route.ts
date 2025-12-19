
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';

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

        const openRouterKey = process.env.OPENROUTER_API_KEY;
        if (!openRouterKey) {
            // Fallback mock if no key (for demo safety)
            return NextResponse.json({
                text: "Mock response: Please configure OPENROUTER_API_KEY in .env to get real AI responses."
            });
        }

        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${openRouterKey}`,
                "Content-Type": "application/json",
                // "HTTP-Referer": "https://editur.ai", // Optional
            },
            body: JSON.stringify({
                model: "meta-llama/llama-3-8b-instruct:free", // Use a cheap/free model for ideas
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

    } catch (error: any) {
        console.error("AI Text Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
