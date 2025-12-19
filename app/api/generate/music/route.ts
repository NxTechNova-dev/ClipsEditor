
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import Replicate from "replicate";

export const maxDuration = 300; // 5 mins

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { prompt, duration, mood } = await req.json();

        if (!prompt) {
            return NextResponse.json({ error: "Prompt required" }, { status: 400 });
        }

        // 1. Get Replicate Token
        // Check MusicProvider specific config first
        let apiKey = process.env.REPLICATE_API_TOKEN;

        const musicProvider = await prisma.musicProvider.findUnique({
            where: { slug: "replicate-musicgen" }
        });
        if (musicProvider && musicProvider.apiKey) {
            apiKey = musicProvider.apiKey;
        } else {
            // Fallback to General AI Provider
            const aiProvider = await prisma.aiProvider.findUnique({
                where: { slug: "replicate" }
            });
            if (aiProvider && aiProvider.apiKey) {
                apiKey = aiProvider.apiKey;
            }
        }

        if (!apiKey) {
            return NextResponse.json({ error: "AI Provider not configured (Replicate)" }, { status: 500 });
        }

        const replicate = new Replicate({ auth: apiKey });

        // 2. Prepare Input
        // Enhance prompt with mood
        const fullPrompt = mood ? `${mood} style. ${prompt}` : prompt;
        const durationSec = duration || 30;

        // 3. Run (Blocking for simplicity, though webhooks preferred for long jobs)
        // MusicGen Large is slow. "meta/musicgen"
        // Version: facebook/musicgen-small or large. Using a popular version hash.
        // "meta/musicgen:7a76a8258b23fae65c5a22debb8841d1d7e816b75c2f24218cd2bd8573787906" (stereo-large?).
        // Or "meta/musicgen:b05b1dff1d8c6dc63d14b0cdb42135378dcb5e16b052b6875291b430cc364ad9"

        const output = await replicate.run(
            "meta/musicgen:7a76a8258b23fae65c5a22debb8841d1d7e816b75c2f24218cd2bd8573787906",
            {
                input: {
                    prompt: fullPrompt,
                    model_version: "stereo-large",
                    duration: Math.min(durationSec, 30) // Limit to 30s for interactivity/cost unless override
                }
            }
        );

        // Output is usually the Audio URL (or object?)
        // Replicate MusicGen output is typically a string (URL) or array.

        return NextResponse.json({
            status: 'succeeded',
            output: output, // URL
            id: 'generated-' + Date.now()
        });

    } catch (e: any) {
        console.error("Music Gen Error:", e);
        return NextResponse.json({ error: e.message || "Generation Failed" }, { status: 500 });
    }
}
