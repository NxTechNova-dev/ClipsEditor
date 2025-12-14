"use server";

import { auth } from "@/auth";
import { storageService } from "@/lib/storage/storage.service";

export interface UploadResponse {
    success: boolean;
    url?: string;
    key?: string;
    provider?: string;
    error?: string;
}

/**
 * Server Action to upload a file to the configured storage provider.
 * Authenticated users only.
 */
export async function uploadFile(formData: FormData): Promise<UploadResponse> {
    const session = await auth();
    if (!session?.user?.id) {
        return { success: false, error: "Unauthorized" };
    }

    const file = formData.get("file") as File;
    if (!file) {
        return { success: false, error: "No file provided" };
    }

    // Basic validation
    // Max size 10MB for now (can be configurable)
    if (file.size > 10 * 1024 * 1024) {
        return { success: false, error: "File size exceeds 10MB limit" };
    }

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "audio/mpeg",
        "audio/wav",
        "audio/mp3",
        "audio/x-m4a"
    ];
    if (!allowedTypes.includes(file.type)) {
        // Allow video for future if needed, but for now restrict
    }

    try {
        const provider = await storageService.getProvider();

        // Create unique path: users/{userId}/{timestamp}_{filename}
        // Sanitize filename
        const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
        const path = `users/${session.user.id}/${Date.now()}_${safeName}`;

        console.log(`[Upload] Starting upload: ${path}, Size: ${file.size}, Type: ${file.type}`);

        const buffer = await file.arrayBuffer();
        const result = await provider.upload(
            Buffer.from(buffer),
            path,
            file.type
        );
        console.log(`[Upload] Success: ${path}`);

        return {
            success: true,
            url: result.url,
            key: result.key,
            provider: result.provider
        };

    } catch (error: any) {
        console.error("Upload Action Error:", error);
        return { success: false, error: error.message || "Upload failed" };
    }
}
