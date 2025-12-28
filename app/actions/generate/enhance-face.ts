"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import fs from "fs";
import path from "path";
// Note: Using raw API instead of Replicate SDK for GFPGAN (SDK returns {} but raw API works)

// Get the base URL for constructing full public URLs
function getBaseUrl(): string {
    // Priority: APP_URL > NEXTAUTH_URL > VERCEL_URL > localhost
    if (process.env.APP_URL) {
        return process.env.APP_URL.replace(/\/$/, ''); // Remove trailing slash
    }
    if (process.env.NEXTAUTH_URL) {
        return process.env.NEXTAUTH_URL.replace(/\/$/, '');
    }
    if (process.env.VERCEL_URL) {
        return `https://${process.env.VERCEL_URL}`;
    }
    return 'http://localhost:3000';
}

// Convert a relative path to a full public URL
function toPublicUrl(urlOrPath: string): string {
    // Already a full URL
    if (urlOrPath.startsWith('http://') || urlOrPath.startsWith('https://')) {
        return urlOrPath;
    }
    // Relative path - prepend base URL
    const baseUrl = getBaseUrl();
    return `${baseUrl}${urlOrPath.startsWith('/') ? '' : '/'}${urlOrPath}`;
}

export async function enhanceFaceWithAI(imageUrls: string[]): Promise<{ success: boolean; candidates: string[]; error?: string }> {
    try {
        const session = await auth();
        if (!session?.user?.id) return { success: false, candidates: [], error: "Unauthorized" };

        if (!imageUrls || imageUrls.length === 0) {
            return { success: false, candidates: [], error: "No reference images provided" };
        }

        console.log(`[Enhance] Starting enhancement for ${imageUrls.length} images`);
        console.log(`[Enhance] Base URL: ${getBaseUrl()}`);
        console.log(`[Enhance] Received URLs:`, JSON.stringify(imageUrls, null, 2));

        // --- PIPELINE-BASED PROVIDER RESOLUTION ---
        let apiKey: string | null = null;
        let modelId: string = "tencentarc/gfpgan:0fbacf7afc6c144e5be9767cff80f25aff23e52b0708f17e20f9879b2f21516c";

        // Try to get AI_TRAINING pipeline config
        const pipeline = await prisma.featurePipeline.findUnique({
            where: { featureKey: 'AI_TRAINING' }
        });

        if (pipeline?.config && typeof pipeline.config === 'object') {
            const config = pipeline.config as any;
            const faceStep = config.steps?.find((s: any) => s.id === 'face_enhancement');
            if (faceStep?.config) {
                if (faceStep.config.modelId && faceStep.config.modelId !== 'SYSTEM_DEFAULT') {
                    modelId = faceStep.config.modelId;
                }
                if (faceStep.config.providerId && faceStep.config.providerId !== 'SYSTEM_DEFAULT') {
                    const provider = await prisma.aiProvider.findUnique({ where: { id: faceStep.config.providerId } });
                    if (provider?.apiKey && provider.apiKey !== 'configured-in-env') {
                        apiKey = provider.apiKey;
                    }
                }
            }
        }

        // Fallback to Replicate provider from DB or env
        if (!apiKey) {
            const replicateProvider = await prisma.aiProvider.findFirst({
                where: { slug: { contains: 'replicate' } }
            });
            if (replicateProvider?.apiKey && replicateProvider.apiKey !== 'configured-in-env') {
                apiKey = replicateProvider.apiKey;
            }
        }

        // Final fallback to env
        const token = apiKey || process.env.REPLICATE_API_TOKEN;

        if (!token) {
            return {
                success: false,
                candidates: [],
                error: "Missing Replicate API Key. Please configure it in Admin Panel > AI Providers."
            };
        }

        // Storage base - use Railway volume in production
        const STORAGE_BASE = process.env.STORAGE_PATH ||
            (process.env.NODE_ENV === 'production' ? '/app/storage' : path.join(process.cwd(), 'public', 'storage'));

        // Ensure the storage directory exists
        const storageDir = path.join(STORAGE_BASE, 'training', 'face');
        if (!fs.existsSync(storageDir)) {
            fs.mkdirSync(storageDir, { recursive: true });
        }
        console.log(`[Enhance] Storage dir: ${storageDir}`);

        // 1. Process reference images - convert ALL to full public URLs
        const processedUrls: string[] = [];
        for (const url of imageUrls) {
            try {
                // Skip invalid URLs
                if (!url || url.startsWith("blob:")) {
                    console.warn(`[Enhance] Skipping invalid/blob URL`);
                    continue;
                }

                // Convert to full public URL
                const fullUrl = toPublicUrl(url);
                console.log(`[Enhance] Converted URL: ${url.substring(0, 50)} -> ${fullUrl}`);

                // Validate URL format
                try {
                    new URL(fullUrl);
                    processedUrls.push(fullUrl);
                } catch (urlErr) {
                    console.warn(`[Enhance] Invalid URL format: ${fullUrl}`);
                    continue;
                }
            } catch (e) {
                console.warn(`[Enhance] Failed to process URL:`, url, e);
            }
        }

        if (processedUrls.length === 0) {
            return { success: false, candidates: [], error: "No valid image URLs found. Please ensure images are properly uploaded." };
        }

        console.log(`[Enhance] Processing ${processedUrls.length} images with Replicate model: ${modelId}`);

        // Append version hash if not present
        if (!modelId.includes(':')) {
            modelId = "tencentarc/gfpgan:0fbacf7afc6c144e5be9767cff80f25aff23e52b0708f17e20f9879b2f21516c";
        }

        // 2. Enhance each image using Replicate GFPGAN via raw API
        // (SDK returns {} but raw API works)
        const enhancePromises = processedUrls.slice(0, 5).map(async (imageUrl, index) => {
            try {
                console.log(`[Enhance] Sending to Replicate: ${imageUrl}`);

                // Use raw API instead of SDK (SDK returns {} for some reason)
                const versionHash = modelId.includes(':')
                    ? modelId.split(':')[1]
                    : "0fbacf7afc6c144e5be9767cff80f25aff23e52b0708f17e20f9879b2f21516c";

                const response = await fetch("https://api.replicate.com/v1/predictions", {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${token}`,
                        "Content-Type": "application/json",
                        "Prefer": "wait"  // Wait for completion
                    },
                    body: JSON.stringify({
                        version: versionHash,
                        input: {
                            img: imageUrl,
                            version: "v1.4",
                            scale: 2
                        }
                    })
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    console.error(`[Enhance] Replicate API error:`, errorData);
                    return null;
                }

                const data = await response.json();
                console.log(`[Enhance] Replicate response for image ${index + 1}:`, data.status, data.output ? "has output" : "no output");

                const resultUrl = data.output;

                if (!resultUrl) {
                    console.warn(`[Enhance] No output for image ${index + 1}, status: ${data.status}`);
                    return null;
                }

                // Download the enhanced image from Replicate's temporary URL
                console.log(`[Enhance] Downloading enhanced image from: ${resultUrl}`);
                const downloadRes = await fetch(resultUrl);
                if (!downloadRes.ok) {
                    console.warn(`[Enhance] Failed to download result for image ${index + 1}: ${downloadRes.status}`);
                    return null;
                }

                const arrayBuffer = await downloadRes.arrayBuffer();
                const buffer = Buffer.from(arrayBuffer);

                // Save to local storage in /storage/training/face/
                const timestamp = Date.now();
                const filename = `enhanced_${session.user!.id}_${timestamp}_${index}.jpg`;
                const localPath = path.join(storageDir, filename);

                fs.writeFileSync(localPath, buffer);
                console.log(`[Enhance] Saved enhanced image to: ${localPath}`);

                // Return the public URL path via /api/files route
                // In production: /api/files/training/face/... 
                // In dev: /storage/training/face/...
                const publicPath = process.env.NODE_ENV === 'production'
                    ? `/api/files/training/face/${filename}`
                    : `/storage/training/face/${filename}`;
                console.log(`[Enhance] Public URL: ${publicPath}`);
                return publicPath;

            } catch (e: any) {
                console.error(`[Enhance] Failed to process image ${index + 1}:`, e.message || e);
                return null;
            }
        });

        const results = await Promise.all(enhancePromises);
        const successfulPaths = results.filter((p): p is string => p !== null);

        if (successfulPaths.length === 0) {
            return {
                success: false,
                candidates: [],
                error: "Failed to enhance images. The AI service may be temporarily unavailable."
            };
        }

        console.log(`[Enhance] Successfully enhanced ${successfulPaths.length} images`);
        return { success: true, candidates: successfulPaths };

    } catch (error: any) {
        console.error("[Enhance] Action Error:", error);
        return { success: false, candidates: [], error: error.message || "Enhancement failed" };
    }
}
