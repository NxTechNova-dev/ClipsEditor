"use server";

/**
 * Generation Actions
 * 
 * Server actions for the frontend to interact with the Generation Service.
 * Provides autosave, submission, and status tracking for AI video generation.
 */

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { generationService, GenerationConfig, EstimatedCost } from "@/lib/generation/service";
import { GenerationType, GenerationStatus } from "@prisma/client";

// ============================================
// Draft Management
// ============================================

/**
 * Create or update a draft (autosave)
 */
export async function saveDraft(
    config: GenerationConfig,
    existingId?: string
) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const result = await generationService.saveDraft(session.user.id, config, existingId);
    return result;
}

/**
 * Get all drafts for the current user
 */
export async function getDrafts(type?: GenerationType) {
    const session = await auth();
    if (!session?.user?.id) return [];

    return generationService.getDrafts(session.user.id, type);
}

/**
 * Get a specific draft/job by ID
 */
export async function getGeneration(id: string) {
    const session = await auth();
    if (!session?.user?.id) return null;

    return generationService.get(session.user.id, id);
}

/**
 * Delete a draft
 */
export async function deleteDraft(id: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    await generationService.delete(session.user.id, id);
    revalidatePath("/dashboard/generate");
    return { success: true };
}

// Alias for history page
export const deleteGeneration = deleteDraft;

// ============================================
// Cost Estimation
// ============================================

/**
 * Estimate credits before generation
 */
export async function estimateGenerationCost(config: GenerationConfig): Promise<EstimatedCost> {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    return generationService.estimateCost(config);
}

// ============================================
// Job Submission
// ============================================

/**
 * Submit a draft for generation
 */
export async function submitGeneration(id: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const result = await generationService.submit(session.user.id, id);
    revalidatePath("/dashboard/generate");
    return result;
}

/**
 * Create and immediately submit (one-step)
 */
export async function createAndSubmit(config: GenerationConfig) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    // First save as draft
    const draft = await generationService.saveDraft(session.user.id, config);

    // Then submit
    const result = await generationService.submit(session.user.id, draft.id);
    revalidatePath("/dashboard/generate");
    return result;
}

// ============================================
// Job Status & History
// ============================================

/**
 * Get status of a generation job (for polling UI)
 */
export async function getGenerationStatus(id: string) {
    const session = await auth();
    if (!session?.user?.id) return null;

    return generationService.getStatus(session.user.id, id);
}

/**
 * Get generation history
 */
export async function getGenerationHistory(options?: {
    type?: GenerationType;
    status?: GenerationStatus;
    limit?: number;
    offset?: number;
}) {
    const session = await auth();
    if (!session?.user?.id) return [];

    return generationService.getHistory(session.user.id, options);
}

// ============================================
// Job Control
// ============================================

/**
 * Cancel a queued or processing job
 */
export async function cancelGeneration(id: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const success = await generationService.cancel(session.user.id, id);
    revalidatePath("/dashboard/generate");
    return { success };
}

/**
 * Retry a failed job
 */
export async function retryGeneration(id: string) {
    const session = await auth();
    if (!session?.user?.id) throw new Error("Unauthorized");

    const result = await generationService.retry(session.user.id, id);
    revalidatePath("/dashboard/generate");
    return result;
}

// ============================================
// Quick Helpers
// ============================================

/**
 * Get recent generations (for dashboard)
 */
export async function getRecentGenerations(limit: number = 6) {
    const session = await auth();
    if (!session?.user?.id) return [];

    return generationService.getHistory(session.user.id, {
        limit,
        status: undefined // All statuses except DRAFT
    });
}

/**
 * Get in-progress generations (for notification badge)
 */
export async function getActiveGenerations() {
    const session = await auth();
    if (!session?.user?.id) return [];

    return generationService.getHistory(session.user.id, {
        status: GenerationStatus.PROCESSING,
        limit: 10
    });
}
