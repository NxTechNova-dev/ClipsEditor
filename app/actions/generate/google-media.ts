"use server";

import { GoogleMediaService } from "@/lib/ai/google-media";
import { auth } from "@/auth";

const googleService = new GoogleMediaService();

export interface GoogleImageResponse {
    success: boolean;
    imageBase64?: string;
    error?: string;
}

export interface GoogleVideoStartResponse {
    success: boolean;
    operationName?: string;
    error?: string;
}

export interface GoogleOperationStatusResponse {
    success: boolean;
    done: boolean;
    result?: string;
    error?: string;
}

export async function generateGoogleImage(prompt: string): Promise<GoogleImageResponse> {
    try {
        const session = await auth();
        if (!session?.user) return { success: false, error: "Unauthorized" };

        console.log("[GoogleMedia] Generating Image with Nano Banana:", prompt);
        const imageBase64 = await googleService.generateImage(prompt);

        return { success: true, imageBase64 };
    } catch (error: any) {
        console.error("[GoogleMedia] Image Gen Error:", error);
        return { success: false, error: error.message || "Failed to generate image" };
    }
}

export async function startGoogleVideo(prompt: string): Promise<GoogleVideoStartResponse> {
    try {
        const session = await auth();
        if (!session?.user) return { success: false, error: "Unauthorized" };

        console.log("[GoogleMedia] Starting Video with VEO 3.1:", prompt);
        const operationName = await googleService.startVideoGeneration(prompt);

        return { success: true, operationName };
    } catch (error: any) {
        console.error("[GoogleMedia] Video Start Error:", error);
        return { success: false, error: error.message || "Failed to start video generation" };
    }
}

export async function checkGoogleOperation(operationName: string): Promise<GoogleOperationStatusResponse> {
    try {
        const session = await auth();
        if (!session?.user) return { success: false, done: false, error: "Unauthorized" };

        const status = await googleService.getOperationStatus(operationName);

        if (status.error) {
            return { success: false, done: true, error: JSON.stringify(status.error) };
        }

        return {
            success: true,
            done: status.done,
            result: status.result
        };
    } catch (error: any) {
        console.error("[GoogleMedia] Operation Check Error:", error);
        return { success: false, done: false, error: error.message };
    }
}
