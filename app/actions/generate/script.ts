"use server";

import { GoogleMediaService } from "../../../lib/ai/google-media";
import { auth } from "../../../auth";

const googleService = new GoogleMediaService();

export async function generateUGCScript(product: string, benefit: string, pattern: string) {
    try {
        const session = await auth();
        if (!session?.user) {
            return { success: false, error: "Unauthorized" };
        }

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

        const script = await googleService.generateText(prompt);

        return { success: true, script: script.replace(/^["']|["']$/g, '').trim() };

    } catch (error: any) {
        console.error("Script generation failed:", error);
        return { success: false, error: error.message || "Failed to generate script" };
    }
}
