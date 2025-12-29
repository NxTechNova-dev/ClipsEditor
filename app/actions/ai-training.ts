"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getTrainingLimits } from "./features";
import { storageService } from "@/lib/storage/storage.service";

// --- Face ID Actions ---

export async function createFaceId(name: string, mainImage: string, backupImages: string[]) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const userId = session.user.id;
    const limits = await getTrainingLimits();

    if (!limits.canTrainFace) {
        throw new Error("Face Training is not enabled for your plan.");
    }

    // Count existing Face personas
    const currentCount = await prisma.aIPersona.count({
        where: { userId, type: "FACE" }
    });

    if (currentCount >= limits.maxFaceModels) {
        throw new Error(`You have reached the limit of ${limits.maxFaceModels} Face IDs.`);
    }

    // Create the Face ID record using AIPersona model
    const face = await prisma.aIPersona.create({
        data: {
            userId,
            type: "FACE",
            name,
            status: "READY",
            thumbnailUrl: mainImage, // Use main image as thumbnail
            data: {
                mainImage,
                backupImages,
                originalImages: [mainImage, ...backupImages]
            }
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
    const face = await prisma.aIPersona.findUnique({ where: { id } });
    if (!face || face.userId !== userId || face.type !== "FACE") {
        throw new Error("Face ID not found or unauthorized");
    }

    // Delete associated files from storage
    try {
        const data = face.data as any;
        if (data?.mainImage) {
            const provider = await storageService.getProvider();
            // Extract key from URL path
            const url = data.mainImage;
            const key = url.includes('/api/files/')
                ? url.replace('/api/files/', '')
                : url.replace('/storage/', '');
            if (key) await provider.delete(key);
        }
    } catch (e) {
        console.warn("[FaceID] Failed to delete files:", e);
    }

    // Delete from DB
    await prisma.aIPersona.delete({ where: { id } });

    revalidatePath("/dashboard/generate/training");
    return { success: true };
}

export async function getFaceIds() {
    const session = await auth();
    console.log('[getFaceIds] Session user:', session?.user?.id, session?.user?.email);

    if (!session?.user?.id) {
        console.log('[getFaceIds] No session, returning empty');
        return [];
    }

    const faces = await prisma.aIPersona.findMany({
        where: { userId: session.user.id, type: "FACE" },
        orderBy: { createdAt: 'desc' }
    });

    console.log(`[getFaceIds] Found ${faces.length} faces for user ${session.user.id}`);

    // Transform to expected format for UI
    return faces.map(f => {
        const data = f.data as any;
        return {
            id: f.id,
            name: f.name,
            status: f.status.toLowerCase(),
            mainImage: data?.mainImage || f.thumbnailUrl || null,
            thumbnailUrl: f.thumbnailUrl || data?.mainImage || null,
            backupImages: data?.backupImages || [],
            usageCount: f.usageCount,
            lastUsedAt: f.lastUsedAt,
            createdAt: f.createdAt
        };
    });
}


// --- Voice Cloning Actions ---

export type VoiceProvider = 'local' | 'replicate' | 'elevenlabs';

interface CreateVoiceOptions {
    name: string;
    audioUrl: string;
    provider?: VoiceProvider;
}

/**
 * Create a voice clone
 * Default: 'local' - just stores the audio sample for XTTS speaker reference
 * Optional: 'elevenlabs' - creates actual voice clone on ElevenLabs
 */
export async function createVoiceClone(name: string, fileUrl: string, provider: VoiceProvider = 'local') {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const userId = session.user.id;
    const limits = await getTrainingLimits();

    if (!limits.canCloneVoice) {
        throw new Error("Voice Cloning is not enabled for your plan.");
    }

    const currentCount = await prisma.aIPersona.count({
        where: { userId, type: "VOICE" }
    });

    if (currentCount >= limits.maxVoiceModels) {
        throw new Error(`You have reached the limit of ${limits.maxVoiceModels} custom voices.`);
    }

    let providerVoiceId: string | null = null;

    // If ElevenLabs provider, create actual voice clone
    if (provider === 'elevenlabs') {
        const elevenLabsResult = await createElevenLabsVoiceClone(name, fileUrl);
        if (elevenLabsResult.voiceId) {
            providerVoiceId = elevenLabsResult.voiceId;
        }
    }

    const voice = await prisma.aIPersona.create({
        data: {
            userId,
            type: "VOICE",
            name,
            status: "READY",
            provider: provider,
            providerVoiceId: providerVoiceId,
            data: {
                sampleUrl: fileUrl
            }
        }
    });

    revalidatePath("/dashboard/generate/training");
    return { success: true, voice, providerVoiceId };
}

/**
 * Helper: Create voice clone on ElevenLabs
 */
async function createElevenLabsVoiceClone(name: string, audioUrl: string): Promise<{ voiceId: string | null }> {
    try {
        // Get API key from provider table
        const provider = await prisma.aiProvider.findFirst({
            where: {
                OR: [
                    { slug: 'elevenlabs' },
                    { name: { contains: 'Eleven', mode: 'insensitive' } }
                ]
            }
        });

        const apiKey = provider?.apiKey || process.env.ELEVENLABS_API_KEY;
        if (!apiKey) {
            console.log('[VoiceClone] ElevenLabs API key not configured, using local');
            return { voiceId: null };
        }

        // Download audio
        const audioRes = await fetch(audioUrl);
        if (!audioRes.ok) throw new Error('Failed to download audio');
        const audioBlob = await audioRes.blob();

        // Create on ElevenLabs
        const formData = new FormData();
        formData.append('name', `Editur_${name}_${Date.now()}`);
        formData.append('files', audioBlob, 'voice_sample.mp3');
        formData.append('description', 'Created via Editur AI Training Studio');

        const response = await fetch('https://api.elevenlabs.io/v1/voices/add', {
            method: 'POST',
            headers: { 'xi-api-key': apiKey },
            body: formData
        });

        if (!response.ok) {
            console.error('[VoiceClone] ElevenLabs error:', await response.text());
            return { voiceId: null };
        }

        const result = await response.json();
        console.log('[VoiceClone] Created ElevenLabs voice:', result.voice_id);
        return { voiceId: result.voice_id };
    } catch (e) {
        console.error('[VoiceClone] ElevenLabs clone failed:', e);
        return { voiceId: null };
    }
}

export async function deleteVoiceClone(id: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const voice = await prisma.aIPersona.findUnique({ where: { id } });
    if (!voice || voice.userId !== session.user.id || voice.type !== "VOICE") {
        throw new Error("Voice not found");
    }

    await prisma.aIPersona.delete({ where: { id } });
    revalidatePath("/dashboard/generate/training");
    return { success: true };
}

export async function getVoiceClones() {
    const session = await auth();
    if (!session?.user?.id) return [];

    const voices = await prisma.aIPersona.findMany({
        where: { userId: session.user.id, type: "VOICE" },
        orderBy: { createdAt: 'desc' }
    });

    return voices.map(v => {
        const data = v.data as any;
        return {
            id: v.id,
            name: v.name,
            status: v.status.toLowerCase(),
            sampleUrl: data?.sampleUrl || null,
            provider: v.provider || 'local',
            providerVoiceId: v.providerVoiceId || null,
            previewAudioUrl: v.previewAudioUrl || null,
            usageCount: v.usageCount,
            lastUsedAt: v.lastUsedAt,
            createdAt: v.createdAt
        };
    });
}

// --- Speech Persona Actions ---

export async function createSpeechPersona(name: string, prompt: string, style: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const persona = await prisma.aIPersona.create({
        data: {
            userId: session.user.id,
            type: "TEXT",
            name,
            status: "READY",
            data: {
                prompt,
                style
            }
        }
    });

    revalidatePath("/dashboard/generate/training");
    return { success: true, persona };
}

export async function deleteSpeechPersona(id: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const persona = await prisma.aIPersona.findUnique({ where: { id } });
    if (!persona || persona.userId !== session.user.id || persona.type !== "TEXT") {
        throw new Error("Unauthorized");
    }

    await prisma.aIPersona.delete({ where: { id } });
    revalidatePath("/dashboard/generate/training");
    return { success: true };
}

export async function getSpeechPersonas() {
    const session = await auth();
    if (!session?.user?.id) return [];

    const personas = await prisma.aIPersona.findMany({
        where: { userId: session.user.id, type: "TEXT" },
        orderBy: { createdAt: 'desc' }
    });

    return personas.map(p => {
        const data = p.data as any;
        return {
            id: p.id,
            name: p.name,
            prompt: data?.prompt || "",
            style: data?.style || "",
            usageCount: p.usageCount,
            lastUsedAt: p.lastUsedAt,
            createdAt: p.createdAt
        };
    });
}

/**
 * Get preset speech persona templates
 */
export function getPersonaTemplates() {
    return [
        {
            id: 'sales-pro',
            name: 'Sales Pro',
            style: 'Persuasive, Confident, Direct',
            prompt: 'You are an expert salesperson. Start with a compelling hook that grabs attention. Use power words and create urgency. Address objections naturally. End with a strong call-to-action. Keep language simple and benefit-focused.',
            icon: '💼'
        },
        {
            id: 'friendly-influencer',
            name: 'Friendly Influencer',
            style: 'Casual, Relatable, Enthusiastic',
            prompt: 'You speak like a friendly social media influencer. Be casual, use conversational language, and show genuine enthusiasm. Share personal experiences when relevant. Use inclusive language like "you and me" and "we". Keep it real and authentic.',
            icon: '✨'
        },
        {
            id: 'expert-teacher',
            name: 'Expert Teacher',
            style: 'Clear, Educational, Authoritative',
            prompt: 'You are a knowledgeable expert explaining concepts clearly. Break down complex ideas into simple terms. Use examples and analogies. Be confident but approachable. Structure information logically and conclude with key takeaways.',
            icon: '📚'
        },
        {
            id: 'storyteller',
            name: 'Storyteller',
            style: 'Engaging, Narrative, Emotional',
            prompt: 'You tell compelling stories that captivate the audience. Start with an intriguing setup. Build tension and interest. Use vivid descriptions and emotional language. Create a satisfying conclusion that ties back to the main message.',
            icon: '🎭'
        },
        {
            id: 'professional',
            name: 'Corporate Professional',
            style: 'Formal, Polished, Business-focused',
            prompt: 'You communicate like a senior business professional. Use proper business language without jargon. Be concise and data-driven when possible. Maintain professionalism while still being engaging. Focus on value propositions and ROI.',
            icon: '👔'
        }
    ];
}

// --- Usage Tracking ---

/**
 * Increment usage count for a persona when used in video generation
 * Called from video/ugc ad generation routes
 */
export async function incrementPersonaUsage(personaId: string) {
    try {
        await prisma.aIPersona.update({
            where: { id: personaId },
            data: {
                usageCount: { increment: 1 },
                lastUsedAt: new Date()
            }
        });
    } catch (e) {
        console.warn('[Persona] Failed to increment usage:', e);
    }
}

/**
 * Get persona by ID (for video generation)
 */
export async function getPersonaById(personaId: string) {
    const persona = await prisma.aIPersona.findUnique({
        where: { id: personaId }
    });

    if (!persona) return null;

    const data = persona.data as any;
    return {
        id: persona.id,
        type: persona.type,
        name: persona.name,
        status: persona.status,
        mainImage: data?.mainImage || persona.thumbnailUrl,
        sampleUrl: data?.sampleUrl,
        provider: persona.provider,
        providerVoiceId: persona.providerVoiceId,
        prompt: data?.prompt,
        style: data?.style
    };
}
