"use server";

import { GoogleMediaService } from "@/lib/ai/google-media";
import { uploadFile } from "@/app/actions/upload";
import { storageService } from "@/lib/storage/storage.service";
import { auth } from "@/auth";
import fs from "fs";
import path from "path";

const googleService = new GoogleMediaService();

export async function enhanceFaceWithAI(imageUrls: string[]): Promise<{ success: boolean; candidates: string[]; error?: string }> {
    try {
        const session = await auth();
        if (!session?.user?.id) return { success: false, candidates: [], error: "Unauthorized" };

        if (!imageUrls || imageUrls.length === 0) {
            return { success: false, candidates: [], error: "No reference images provided" };
        }

        console.log(`[Enhance] Starting enhancement for ${imageUrls.length} images`);

        // 1. Fetch and convert reference images to base64
        const referenceImages: string[] = [];
        for (const url of imageUrls) {
            try {
                let buffer: Buffer;

                // Handle Local Files directly to avoid localhost fetch deadlocks
                if (url.startsWith("/")) {
                    const localPath = path.join(process.cwd(), "public", url);
                    console.log(`[Enhance] Reading local file: ${localPath}`);
                    try {
                        buffer = await fs.promises.readFile(localPath);
                    } catch (readErr) {
                        console.error("[Enhance] Failed to read local file:", localPath, readErr);
                        continue;
                    }
                } else {
                    // Remote URLs
                    console.log(`[Enhance] Fetching remote url: ${url}`);
                    const res = await fetch(url);
                    if (!res.ok) {
                        console.warn(`[Enhance] Failed to fetch ${url}: ${res.status}`);
                        continue;
                    }
                    const arrayBuffer = await res.arrayBuffer();
                    buffer = Buffer.from(arrayBuffer);
                }

                const base64 = buffer.toString("base64");
                referenceImages.push(base64);
            } catch (e) {
                console.warn("Failed to process reference image:", url, e);
            }
        }

        if (referenceImages.length === 0) {
            return { success: false, candidates: [], error: "Failed to process reference images" };
        }

        console.log(`[Enhance] Prepare to generate. References: ${referenceImages.length}`);

        // 2. Generate variations using Google Nano Banana (Gemini)
        // Reduced to 2 for debugging speed and stability
        const prompt = "Generate a professional, high-quality headshot of the person in these reference images. The person should be facing forward, with soft studio lighting. 8k resolution, highly detailed, photorealistic.";

        console.log("[Enhance] Calling Google AI...");
        const generatePromises = Array(5).fill(0).map(() => googleService.generateImage(prompt, referenceImages));

        const results = await Promise.allSettled(generatePromises);
        console.log("[Enhance] AI Generation completed");

        const successfulBase64s = results
            .filter(r => r.status === "fulfilled")
            .map(r => (r as PromiseFulfilledResult<string>).value);

        if (successfulBase64s.length === 0) {
            // Check errors
            const errors = results
                .filter(r => r.status === "rejected")
                .map(r => (r as PromiseRejectedResult).reason);

            console.error("All generations failed:", errors);

            // Extract the most meaningful error message
            let errorMessage = "Failed to generate variations.";
            if (errors.length > 0) {
                const firstError = errors[0];
                if (firstError instanceof Error) {
                    errorMessage = firstError.message;
                } else if (typeof firstError === "string") {
                    errorMessage = firstError;
                } else {
                    errorMessage = JSON.stringify(firstError);
                }
            }

            return { success: false, candidates: [], error: errorMessage };
        }

        // 3. Upload generated images to storage to get stable URLs
        const uploadPromises = successfulBase64s.map(async (base64, index) => {
            const buffer = Buffer.from(base64, "base64");

            // We use the storage provider directly to avoid FormData overhead/mocking
            const provider = await storageService.getProvider();
            const timestamp = Date.now();
            const path = `users/${session.user.id}/generated_face_${timestamp}_${index}.jpg`;

            const result = await provider.upload(buffer, path, "image/jpeg");
            return result.url;
        });

        const uploadedUrls = await Promise.all(uploadPromises);

        return { success: true, candidates: uploadedUrls };

    } catch (error: any) {
        console.error("Enhancement Action Error:", error);
        return { success: false, candidates: [], error: error.message };
    }
}
