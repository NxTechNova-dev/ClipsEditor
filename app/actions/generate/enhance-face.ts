"use server";

import { storageService } from "@/lib/storage/storage.service";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import fs from "fs";
import path from "path";
import Replicate from "replicate";

export async function enhanceFaceWithAI(imageUrls: string[]): Promise<{ success: boolean; candidates: string[]; error?: string }> {
    try {
        const session = await auth();
        if (!session?.user?.id) return { success: false, candidates: [], error: "Unauthorized" };

        if (!imageUrls || imageUrls.length === 0) {
            return { success: false, candidates: [], error: "No reference images provided" };
        }

        console.log(`[Enhance] Starting enhancement for ${imageUrls.length} images`);
        console.log(`[Enhance] Received URLs:`, JSON.stringify(imageUrls.map(u => u.substring(0, 80)), null, 2));

        // --- PIPELINE-BASED PROVIDER RESOLUTION ---
        let apiKey: string | null = null;
        let modelId: string = "tencentarc/gfpgan:0fbacf7afc6c144e5be9767cff80f25aff23e52b0708f17e20f9879b2f21516c"; // Default to GFPGAN

        // Try to get AI_TRAINING pipeline config
        const pipeline = await prisma.featurePipeline.findUnique({
            where: { featureKey: 'AI_TRAINING' }
        });

        if (pipeline?.config && typeof pipeline.config === 'object') {
            const config = pipeline.config as any;
            const faceStep = config.steps?.find((s: any) => s.id === 'face_enhancement');
            if (faceStep?.config) {
                if (faceStep.config.modelId) {
                    modelId = faceStep.config.modelId;
                }
                if (faceStep.config.providerId) {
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

        const replicate = new Replicate({ auth: token });

        // 1. Process reference images and get valid PUBLIC URLs
        // Replicate requires proper HTTP/HTTPS URLs, not blob: or data: URLs
        const processedUrls: string[] = [];
        for (const url of imageUrls) {
            try {
                let imageUrl = url;
                console.log(`[Enhance] Processing URL type: ${url.substring(0, 50)}...`);

                // Handle blob: URLs - these need to be fetched and re-uploaded
                if (url.startsWith("blob:")) {
                    console.log(`[Enhance] Blob URL detected, needs re-upload`);
                    // Blob URLs can't be processed server-side, skip them
                    // The client should send actual file data or public URLs
                    console.warn(`[Enhance] Skipping blob URL - client needs to upload file first`);
                    continue;
                }

                // Handle data: URLs (base64 encoded images)
                if (url.startsWith("data:")) {
                    console.log(`[Enhance] Data URL detected, uploading to storage...`);
                    try {
                        // Extract base64 data from data URL
                        const matches = url.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
                        if (!matches || matches.length !== 3) {
                            console.warn(`[Enhance] Invalid data URL format`);
                            continue;
                        }
                        const mimeType = matches[1];
                        const base64Data = matches[2];
                        const buffer = Buffer.from(base64Data, 'base64');

                        // Upload to storage to get public URL
                        const provider = await storageService.getProvider();
                        const timestamp = Date.now();
                        const ext = mimeType.includes('png') ? 'png' : 'jpg';
                        const storagePath = `temp/face_input_${timestamp}_${Math.random().toString(36).slice(2)}.${ext}`;
                        const result = await provider.upload(buffer, storagePath, mimeType);
                        imageUrl = result.url;
                        console.log(`[Enhance] Uploaded data URL to: ${imageUrl}`);
                    } catch (dataErr) {
                        console.error("[Enhance] Failed to process data URL:", dataErr);
                        continue;
                    }
                }
                // Handle Local Files - need to upload to get public URL
                else if (url.startsWith("/")) {
                    const localPath = path.join(process.cwd(), "public", url);
                    console.log(`[Enhance] Reading local file: ${localPath}`);
                    try {
                        const buffer = await fs.promises.readFile(localPath);
                        // Upload to storage to get public URL
                        const provider = await storageService.getProvider();
                        const timestamp = Date.now();
                        const storagePath = `temp/face_input_${timestamp}_${Math.random().toString(36).slice(2)}.jpg`;
                        const result = await provider.upload(buffer, storagePath, "image/jpeg");
                        imageUrl = result.url;
                        console.log(`[Enhance] Uploaded local file to: ${imageUrl}`);
                    } catch (readErr) {
                        console.error("[Enhance] Failed to read local file:", localPath, readErr);
                        continue;
                    }
                }
                // Validate URL is a proper HTTP/HTTPS URL
                else if (!url.startsWith("http://") && !url.startsWith("https://")) {
                    console.warn(`[Enhance] Invalid URL format (not http/https): ${url.substring(0, 50)}`);
                    continue;
                }

                // Final validation - ensure it's a proper URL
                try {
                    new URL(imageUrl);
                    processedUrls.push(imageUrl);
                    console.log(`[Enhance] Valid URL added: ${imageUrl.substring(0, 80)}...`);
                } catch (urlErr) {
                    console.warn(`[Enhance] URL validation failed for: ${imageUrl.substring(0, 50)}`);
                    continue;
                }
            } catch (e) {
                console.warn("Failed to process reference image:", url.substring(0, 50), e);
            }
        }

        if (processedUrls.length === 0) {
            return { success: false, candidates: [], error: "Failed to process reference images. Please ensure images are properly uploaded." };
        }

        console.log(`[Enhance] Processing ${processedUrls.length} images with Replicate model: ${modelId}`);

        // 2. Enhance each image using Replicate GFPGAN
        const enhancePromises = processedUrls.slice(0, 5).map(async (imageUrl, index) => {
            try {
                console.log(`[Enhance] Processing image ${index + 1}...`);

                // Use GFPGAN for face enhancement
                const output = await replicate.run(modelId as `${string}/${string}:${string}`, {
                    input: {
                        img: imageUrl,
                        version: "v1.4",
                        scale: 2
                    }
                });

                // GFPGAN returns a single URL string
                const resultUrl = typeof output === 'string' ? output : (output as any)?.output || null;

                if (!resultUrl) {
                    console.warn(`[Enhance] No output for image ${index + 1}`);
                    return null;
                }

                // Download and re-upload to our storage for persistence
                const response = await fetch(resultUrl);
                if (!response.ok) {
                    console.warn(`[Enhance] Failed to fetch result for image ${index + 1}`);
                    return null;
                }

                const arrayBuffer = await response.arrayBuffer();
                const buffer = Buffer.from(arrayBuffer);

                const provider = await storageService.getProvider();
                const timestamp = Date.now();
                const storagePath = `users/${session.user!.id}/enhanced_face_${timestamp}_${index}.jpg`;
                const uploadResult = await provider.upload(buffer, storagePath, "image/jpeg");

                return uploadResult.url;
            } catch (e: any) {
                console.error(`[Enhance] Failed to process image ${index + 1}:`, e);
                return null;
            }
        });

        const results = await Promise.all(enhancePromises);
        const successfulUrls = results.filter((url): url is string => url !== null);

        if (successfulUrls.length === 0) {
            return {
                success: false,
                candidates: [],
                error: "Failed to enhance images. Please try again."
            };
        }

        console.log(`[Enhance] Successfully enhanced ${successfulUrls.length} images`);
        return { success: true, candidates: successfulUrls };

    } catch (error: any) {
        console.error("Enhancement Action Error:", error);
        return { success: false, candidates: [], error: error.message };
    }
}
