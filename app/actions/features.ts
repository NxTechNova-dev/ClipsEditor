"use server";

import { auth } from "@/auth";
import { getFeatureConfigForUser, hasFeatureForUser } from "@/lib/features/service";
import { FeatureKey } from "@/data/featureRegistry";

export interface TrainingLimits {
    maxFaceModels: number;
    maxSeedImages: number;
    maxVoiceModels: number;
    canTrainFace: boolean;
    canCloneVoice: boolean;
}

export async function getTrainingLimits(): Promise<TrainingLimits> {
    const session = await auth();
    if (!session?.user?.id) {
        return {
            maxFaceModels: 0,
            maxSeedImages: 5, // Default low limit for unauth/error
            maxVoiceModels: 0,
            canTrainFace: false,
            canCloneVoice: false,
        };
    }

    const userId = session.user.id;
    const userRole = session.user.role;

    // Admin Bypass: Grant full access
    if (userRole === 'ADMIN') {
        return {
            maxFaceModels: 100,
            maxSeedImages: 50,
            maxVoiceModels: 100,
            canTrainFace: true,
            canCloneVoice: true,
        };
    }

    const [faceConfig, voiceConfig, canTrainFace, canCloneVoice] = await Promise.all([
        getFeatureConfigForUser(userId, FeatureKey.face_training),
        getFeatureConfigForUser(userId, FeatureKey.voice_cloning),
        hasFeatureForUser(userId, FeatureKey.face_training),
        hasFeatureForUser(userId, FeatureKey.voice_cloning),
    ]);

    // Parse Configs (Defaults if not set)
    // Default: Starter Plan limits
    const maxFaceModels = (faceConfig as any)?.max_models ?? 1;
    const maxSeedImages = (faceConfig as any)?.max_seed_images ?? 5;
    const maxVoiceModels = (voiceConfig as any)?.max_models ?? 1;

    return {
        maxFaceModels,
        maxSeedImages,
        maxVoiceModels,
        canTrainFace,
        canCloneVoice
    };
}
