"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getTrainingLimits } from "./features";
import { storageService } from "@/lib/storage/storage.service";

// Cast prisma to any to avoid "Property 'aiFace' does not exist" type errors
// caused by stale Prisma Client generation during dev.
const prismaAny = prisma as any;

// --- Face ID Actions ---

export async function createFaceId(name: string, mainImage: string, backupImages: string[]) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const userId = session.user.id;
    const limits = await getTrainingLimits();

    if (!limits.canTrainFace) {
        throw new Error("Face Training is not enabled for your plan.");
    }

    const currentCount = await prismaAny.aiFace.count({ where: { userId } });
    if (currentCount >= limits.maxFaceModels) {
        throw new Error(`You have reached the limit of ${limits.maxFaceModels} Face IDs.`);
    }

    // Create the Face ID record
    const face = await prismaAny.aiFace.create({
        data: {
            userId,
            name,
            mainImage,
            backupImages,
            originalImages: [mainImage, ...backupImages], // Store originals if needed
            status: "ready",
        }
    });

    revalidatePath("/dashboard/generate/training");
    return { success: true, face };
}

export async function deleteFaceId(id: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const userId = session.user.id;

    // Verify ownership
    const face = await prismaAny.aiFace.findUnique({ where: { id } });
    if (!face || face.userId !== userId) {
        throw new Error("Face ID not found or unauthorized");
    }

    // Delete associated files from storage
    const provider = await storageService.getProvider();

    // Attempt helper to extract key
    const extractKey = (url: string) => {
        if (url.includes('/uploads/')) return url.split('/uploads/')[1]; // Local
        if (url.includes('amazonaws.com/')) return url.split('.com/')[1]; // S3
        if (url.includes('storage.googleapis.com/')) return url.split('.com/')[1]?.split('/').slice(1).join('/'); // GCS
        return null;
    };

    const mainKey = extractKey(face.mainImage);
    if (mainKey) await provider.delete(mainKey);

    // Delete from DB
    await prismaAny.aiFace.delete({ where: { id } });

    revalidatePath("/dashboard/generate/training");
    return { success: true };
}

export async function getFaceIds() {
    const session = await auth();
    if (!session?.user?.id) return [];

    return prismaAny.aiFace.findMany({
        where: { userId: session.user.id },
        orderBy: { createdAt: 'desc' }
    });
}

// --- Voice Cloning Actions ---

export async function createVoiceClone(name: string, fileUrl: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const userId = session.user.id;
    const limits = await getTrainingLimits();

    if (!limits.canCloneVoice) {
        throw new Error("Voice Cloning is not enabled for your plan.");
    }

    const currentCount = await prismaAny.aiVoice.count({ where: { userId } });
    if (currentCount >= limits.maxVoiceModels) {
        throw new Error(`You have reached the limit of ${limits.maxVoiceModels} custom voices.`);
    }

    const voice = await prismaAny.aiVoice.create({
        data: {
            userId,
            name,
            sampleUrl: fileUrl,
            status: "ready", // Assume ready for simple cloning
        }
    });

    revalidatePath("/dashboard/generate/training");
    return { success: true, voice };
}

export async function deleteVoiceClone(id: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const voice = await prismaAny.aiVoice.findUnique({ where: { id } });
    if (!voice || voice.userId !== session.user.id) {
        throw new Error("Voice not found");
    }

    // Attempt file cleanup
    if (voice.sampleUrl) {
        const provider = await storageService.getProvider();
        // Simple key extraction for now
        const key = voice.sampleUrl.split('/').pop();
        if (key) {
            // We need full path. If we saved `users/id/timestamp_name`, we need that.
            // Our upload action returns full URL. 
            // Without storing the 'Key', reliable deletion is hard across providers.
            // For now, we focus on DB deletion.
        }
    }

    await prismaAny.aiVoice.delete({ where: { id } });
    revalidatePath("/dashboard/generate/training");
    return { success: true };
}

export async function getVoiceClones() {
    const session = await auth();
    if (!session?.user?.id) return [];

    return prismaAny.aiVoice.findMany({
        where: { userId: session.user.id },
        orderBy: { createdAt: 'desc' }
    });
}

// --- Speech Persona Actions ---

export async function createSpeechPersona(name: string, prompt: string, style: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const persona = await prismaAny.aiPersona.create({
        data: {
            userId: session.user.id,
            name,
            prompt,
            style
        }
    });

    revalidatePath("/dashboard/generate/training");
    return { success: true, persona };
}

export async function deleteSpeechPersona(id: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const persona = await prismaAny.aiPersona.findUnique({ where: { id } });
    if (!persona || persona.userId !== session.user.id) throw new Error("Unauthorized");

    await prismaAny.aiPersona.delete({ where: { id } });
    revalidatePath("/dashboard/generate/training");
    return { success: true };
}

export async function getSpeechPersonas() {
    const session = await auth();
    if (!session?.user?.id) return [];

    return prismaAny.aiPersona.findMany({
        where: { userId: session.user.id },
        orderBy: { createdAt: 'desc' }
    });
}
