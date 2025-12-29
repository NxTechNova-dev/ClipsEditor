"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

/**
 * Get user's voice clones
 */
export async function getVoiceClones() {
    const session = await auth();
    if (!session?.user?.id) return [];

    const voices = await prisma.aIPersona.findMany({
        where: {
            userId: session.user.id,
            type: "VOICE",
            status: "READY"
        },
        orderBy: { createdAt: 'desc' }
    });

    return voices.map(v => {
        const data = v.data as any;
        return {
            id: v.id,
            name: v.name,
            sampleUrl: data?.sampleUrl || null,
            elevenLabsVoiceId: data?.elevenLabsVoiceId || null,
            provider: data?.provider || 'local',
            createdAt: v.createdAt
        };
    });
}

/**
 * Create voice clone with ElevenLabs
 */
export async function createVoiceCloneWithElevenLabs(name: string, audioFileUrl: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    // Get ElevenLabs API key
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
        throw new Error("ElevenLabs API key not configured");
    }

    // Download the audio file
    const audioResponse = await fetch(audioFileUrl);
    if (!audioResponse.ok) {
        throw new Error("Failed to download audio file");
    }
    const audioBlob = await audioResponse.blob();

    // Create voice clone on ElevenLabs
    const formData = new FormData();
    formData.append('name', `Editur_${name}_${Date.now()}`);
    formData.append('files', audioBlob, 'voice_sample.mp3');
    formData.append('description', `Voice clone for ${session.user.email}`);

    const response = await fetch('https://api.elevenlabs.io/v1/voices/add', {
        method: 'POST',
        headers: {
            'xi-api-key': apiKey
        },
        body: formData
    });

    if (!response.ok) {
        const error = await response.text();
        console.error('[VoiceClone] ElevenLabs error:', error);
        throw new Error(`Failed to create voice clone: ${response.status}`);
    }

    const result = await response.json();
    const elevenLabsVoiceId = result.voice_id;

    // Save to database
    const voice = await prisma.aIPersona.create({
        data: {
            userId: session.user.id,
            type: "VOICE",
            name,
            status: "READY",
            data: {
                sampleUrl: audioFileUrl,
                elevenLabsVoiceId,
                provider: 'elevenlabs'
            }
        }
    });

    revalidatePath("/dashboard/generate/training");
    return { success: true, voice, elevenLabsVoiceId };
}

/**
 * Delete voice clone
 */
export async function deleteVoiceClone(voiceId: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const voice = await prisma.aIPersona.findFirst({
        where: {
            id: voiceId,
            userId: session.user.id,
            type: "VOICE"
        }
    });

    if (!voice) {
        throw new Error("Voice not found");
    }

    // Optionally delete from ElevenLabs
    const data = voice.data as any;
    if (data?.elevenLabsVoiceId && data?.provider === 'elevenlabs') {
        try {
            const provider = await prisma.aiProvider.findFirst({
                where: {
                    OR: [
                        { slug: 'elevenlabs' },
                        { name: { contains: 'Eleven', mode: 'insensitive' } }
                    ]
                }
            });
            const apiKey = provider?.apiKey || process.env.ELEVENLABS_API_KEY;

            if (apiKey) {
                await fetch(`https://api.elevenlabs.io/v1/voices/${data.elevenLabsVoiceId}`, {
                    method: 'DELETE',
                    headers: { 'xi-api-key': apiKey }
                });
            }
        } catch (e) {
            console.warn('[VoiceClone] Failed to delete from ElevenLabs:', e);
        }
    }

    await prisma.aIPersona.delete({ where: { id: voiceId } });

    revalidatePath("/dashboard/generate/training");
    return { success: true };
}

/**
 * Generate TTS with voice clone (for use in video generation)
 */
export async function generateTTSWithVoice(
    text: string,
    voiceId?: string
): Promise<string> {
    const session = await auth();

    // Get ElevenLabs key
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
        throw new Error("ElevenLabs API key not configured");
    }

    // Get voice ID - either user's clone or default
    let elevenLabsVoiceId = 'EXAVITQu4vr4xnSDxMaL'; // Default: Sarah

    if (voiceId && session?.user?.id) {
        const voice = await prisma.aIPersona.findFirst({
            where: {
                id: voiceId,
                userId: session.user.id,
                type: "VOICE",
                status: "READY"
            }
        });

        const data = voice?.data as any;
        if (data?.elevenLabsVoiceId) {
            elevenLabsVoiceId = data.elevenLabsVoiceId;
        }
    }

    // Generate TTS
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${elevenLabsVoiceId}`, {
        method: 'POST',
        headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            text: text.substring(0, 5000),
            model_id: 'eleven_multilingual_v2',
            voice_settings: {
                stability: 0.5,
                similarity_boost: 0.8
            }
        })
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`ElevenLabs TTS error: ${response.status} - ${error}`);
    }

    // Return audio as base64 for now
    // In production, upload to storage and return URL
    const audioBuffer = await response.arrayBuffer();
    const base64 = Buffer.from(audioBuffer).toString('base64');
    return `data:audio/mpeg;base64,${base64}`;
}
