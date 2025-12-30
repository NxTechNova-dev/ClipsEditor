/**
 * Generation Service
 * 
 * Unified service for handling all AI video generation types:
 * - Faceless videos
 * - Video Ads
 * - UGC Ads
 * - Talking Head
 * - Custom
 * 
 * Features:
 * - Draft autosave
 * - Webhook-based progress updates
 * - Credit estimation
 * - Retry logic
 */

import { prisma } from '@/lib/prisma';
import { GenerationType, GenerationStatus } from '@prisma/client';
import crypto from 'crypto';
import { processUGCJob } from './processors/ugc';
import { processVideoAdJob } from './processors/video-ad';
import { processFacelessJob } from './processors/faceless';

// ============================================
// Types
// ============================================

export interface ProductInfo {
    name: string;
    description?: string;
    benefits?: string[];
    url?: string;
    targetAudience?: string;
}

export interface ScriptSection {
    index: number;
    type: 'hook' | 'problem' | 'solution' | 'cta' | 'scene' | 'beat';
    text: string;
    duration?: number;
    visualPrompt?: string;
}

export interface GenerationConfig {
    type: GenerationType;
    title?: string;

    // Content
    script?: ScriptSection[];
    productInfo?: ProductInfo;

    // AI Personas
    faceId?: string;
    voiceId?: string;
    personaId?: string;

    // Style
    adType?: string;
    templateCode?: string;
    visualStyle?: string;
    voiceStyle?: string;
    musicStyle?: string;
    aspectRatio?: '9:16' | '16:9' | '1:1';
    duration?: number;

    // Assets
    logoUrl?: string;
    productImageUrl?: string;
}

export interface DraftSaveResult {
    id: string;
    status: GenerationStatus;
    updatedAt: Date;
}

export interface EstimatedCost {
    totalCredits: number;
    breakdown: { step: string; credits: number }[];
    estimatedDuration: string;
}

export interface JobStatus {
    id: string;
    status: GenerationStatus;
    progress: number;
    currentStep: string | null;
    error: string | null;
    outputUrl: string | null;
    thumbnailUrl: string | null;
}

// ============================================
// Generation Service
// ============================================

export class GenerationService {

    /**
     * Create or update a draft (autosave)
     */
    async saveDraft(
        userId: string,
        config: GenerationConfig,
        existingId?: string
    ): Promise<DraftSaveResult> {
        const data = {
            userId,
            type: config.type,
            status: GenerationStatus.DRAFT,
            title: config.title || 'Untitled',
            script: config.script ? JSON.parse(JSON.stringify(config.script)) : null,
            productInfo: config.productInfo ? JSON.parse(JSON.stringify(config.productInfo)) : null,
            faceId: config.faceId,
            voiceId: config.voiceId,
            personaId: config.personaId,
            adType: config.adType,
            templateCode: config.templateCode,
            visualStyle: config.visualStyle,
            voiceStyle: config.voiceStyle,
            musicStyle: config.musicStyle,
            aspectRatio: config.aspectRatio || '9:16',
            duration: config.duration,
            logoUrl: config.logoUrl,
            productImageUrl: config.productImageUrl,
        };

        if (existingId) {
            // Update existing draft
            const updated = await prisma.generatedVideo.update({
                where: { id: existingId, userId }, // Ensure user owns it
                data,
                select: { id: true, status: true, updatedAt: true }
            });
            return updated;
        } else {
            // Create new draft
            const created = await prisma.generatedVideo.create({
                data,
                select: { id: true, status: true, updatedAt: true }
            });
            return created;
        }
    }

    /**
     * Get all drafts for a user
     */
    async getDrafts(userId: string, type?: GenerationType) {
        return prisma.generatedVideo.findMany({
            where: {
                userId,
                status: GenerationStatus.DRAFT,
                ...(type ? { type } : {})
            },
            orderBy: { updatedAt: 'desc' },
            select: {
                id: true,
                type: true,
                title: true,
                productInfo: true,
                thumbnailUrl: true,
                createdAt: true,
                updatedAt: true
            }
        });
    }

    /**
     * Get a specific draft/job
     */
    async get(userId: string, id: string) {
        return prisma.generatedVideo.findFirst({
            where: { id, userId }
        });
    }

    /**
     * Estimate credits before generation
     */
    estimateCost(config: GenerationConfig): EstimatedCost {
        const breakdown: { step: string; credits: number }[] = [];

        // Script generation (if empty script)
        if (!config.script || config.script.length === 0) {
            breakdown.push({ step: 'Script Generation', credits: 1 });
        }

        // TTS
        breakdown.push({ step: 'Voice Generation', credits: 2 });

        // Visual generation based on type
        if (config.type === 'FACELESS') {
            const sceneCount = config.script?.length || 5;
            breakdown.push({ step: `Image Generation (${sceneCount} scenes)`, credits: sceneCount });
        } else {
            // Talking head types
            breakdown.push({ step: 'Talking Head Video', credits: 5 });
        }

        // Music if requested
        if (config.musicStyle && config.musicStyle !== 'none') {
            breakdown.push({ step: 'Background Music', credits: 1 });
        }

        // Final composition
        breakdown.push({ step: 'Video Composition', credits: 1 });

        const totalCredits = breakdown.reduce((sum, b) => sum + b.credits, 0);
        const durationMin = Math.ceil(totalCredits * 0.5); // Rough estimate: 30s per credit

        return {
            totalCredits,
            breakdown,
            estimatedDuration: `${durationMin}-${durationMin + 2} minutes`
        };
    }

    /**
     * Submit job for generation
     */
    async submit(userId: string, id: string): Promise<{ success: boolean; jobId: string }> {
        // Get the draft
        const draft = await prisma.generatedVideo.findFirst({
            where: { id, userId, status: GenerationStatus.DRAFT }
        });

        if (!draft) {
            throw new Error('Draft not found');
        }

        // Generate webhook secret for this job
        const webhookSecret = crypto.randomBytes(16).toString('hex');

        // Update to QUEUED
        await prisma.generatedVideo.update({
            where: { id },
            data: {
                status: GenerationStatus.QUEUED,
                queuedAt: new Date(),
                webhookSecret,
                progress: 0,
                currentStep: 'Queued for processing...',
                error: null
            }
        });

        // NOTE: In production, this would trigger a background job worker
        // For now, we'll call the processor directly (async, non-blocking)
        this.processJobAsync(id).catch(err => {
            console.error(`[GenerationService] Job ${id} failed:`, err);
        });

        return { success: true, jobId: id };
    }

    /**
     * Get job status
     */
    async getStatus(userId: string, id: string): Promise<JobStatus | null> {
        const job = await prisma.generatedVideo.findFirst({
            where: { id, userId },
            select: {
                id: true,
                status: true,
                progress: true,
                currentStep: true,
                error: true,
                outputUrl: true,
                thumbnailUrl: true
            }
        });

        return job;
    }

    /**
     * Get generation history
     */
    async getHistory(userId: string, options?: {
        type?: GenerationType;
        status?: GenerationStatus;
        limit?: number;
        offset?: number;
    }) {
        const { type, status, limit = 20, offset = 0 } = options || {};

        return prisma.generatedVideo.findMany({
            where: {
                userId,
                ...(type ? { type } : {}),
                ...(status ? { status } : { status: { not: GenerationStatus.DRAFT } })
            },
            orderBy: { createdAt: 'desc' },
            take: limit,
            skip: offset,
            select: {
                id: true,
                type: true,
                status: true,
                title: true,
                thumbnailUrl: true,
                outputUrl: true,
                progress: true,
                creditsUsed: true,
                createdAt: true,
                completedAt: true
            }
        });
    }

    /**
     * Cancel a queued/processing job
     */
    async cancel(userId: string, id: string): Promise<boolean> {
        const job = await prisma.generatedVideo.findFirst({
            where: {
                id,
                userId,
                status: { in: [GenerationStatus.QUEUED, GenerationStatus.PROCESSING] }
            }
        });

        if (!job) return false;

        // TODO: Cancel external job (Replicate) if processing

        await prisma.generatedVideo.update({
            where: { id },
            data: {
                status: GenerationStatus.CANCELLED,
                completedAt: new Date()
            }
        });

        return true;
    }

    /**
     * Retry a failed job
     */
    async retry(userId: string, id: string): Promise<{ success: boolean; jobId: string }> {
        const job = await prisma.generatedVideo.findFirst({
            where: { id, userId, status: GenerationStatus.FAILED }
        });

        if (!job) {
            throw new Error('Failed job not found');
        }

        // Reset to DRAFT and resubmit
        await prisma.generatedVideo.update({
            where: { id },
            data: {
                status: GenerationStatus.DRAFT,
                error: null,
                progress: 0,
                retryCount: { increment: 1 }
            }
        });

        return this.submit(userId, id);
    }

    /**
     * Delete a draft or completed job
     */
    async delete(userId: string, id: string): Promise<boolean> {
        const job = await prisma.generatedVideo.findFirst({
            where: { id, userId }
        });

        if (!job) return false;

        // Don't allow deleting processing jobs
        if (job.status === GenerationStatus.PROCESSING) {
            throw new Error('Cannot delete a job that is currently processing');
        }

        await prisma.generatedVideo.delete({ where: { id } });
        return true;
    }

    // ============================================
    // Private Methods - Job Processing
    // ============================================

    /**
     * Process job asynchronously (non-blocking)
     * Called after submit()
     */
    private async processJobAsync(jobId: string): Promise<void> {
        // This runs in a detached async context
        try {
            await this.updateProgress(jobId, 5, 'Starting generation...');

            const job = await prisma.generatedVideo.findUnique({ where: { id: jobId } });
            if (!job) throw new Error('Job not found');

            // Mark as processing
            await prisma.generatedVideo.update({
                where: { id: jobId },
                data: {
                    status: GenerationStatus.PROCESSING,
                    startedAt: new Date()
                }
            });

            // Route to appropriate processor based on type
            switch (job.type) {
                case 'FACELESS':
                    await this.processFacelessJob(jobId, job);
                    break;
                case 'VIDEO_AD':
                    await this.processVideoAdJob(jobId, job);
                    break;
                case 'UGC_AD':
                    await this.processUGCAdJob(jobId, job);
                    break;
                case 'TALKING_HEAD':
                    await this.processTalkingHeadJob(jobId, job);
                    break;
                default:
                    throw new Error(`Unknown generation type: ${job.type}`);
            }

        } catch (error: any) {
            console.error(`[GenerationService] Job ${jobId} error:`, error);
            await prisma.generatedVideo.update({
                where: { id: jobId },
                data: {
                    status: GenerationStatus.FAILED,
                    error: error.message || 'Unknown error',
                    completedAt: new Date()
                }
            });
        }
    }

    /**
     * Update job progress
     */
    private async updateProgress(jobId: string, progress: number, step: string): Promise<void> {
        await prisma.generatedVideo.update({
            where: { id: jobId },
            data: { progress, currentStep: step }
        });
    }

    /**
     * Mark job as complete
     */
    private async completeJob(jobId: string, outputUrl: string, thumbnailUrl?: string, creditsUsed?: number): Promise<void> {
        await prisma.generatedVideo.update({
            where: { id: jobId },
            data: {
                status: GenerationStatus.COMPLETED,
                progress: 100,
                currentStep: 'Complete!',
                outputUrl,
                thumbnailUrl,
                creditsUsed: creditsUsed || 0,
                completedAt: new Date()
            }
        });
    }

    // ============================================
    // Type-Specific Processors (to be implemented)
    // ============================================

    private async processFacelessJob(jobId: string, job: any): Promise<void> {
        await processFacelessJob(jobId, {
            id: job.id,
            userId: job.userId,
            title: job.title,
            script: job.script,
            visualStyle: job.visualStyle,
            voiceStyle: job.voiceStyle,
            musicStyle: job.musicStyle,
            aspectRatio: job.aspectRatio || '16:9'
        });
    }

    private async processVideoAdJob(jobId: string, job: any): Promise<void> {
        await processVideoAdJob(jobId, {
            id: job.id,
            userId: job.userId,
            faceId: job.faceId,
            voiceId: job.voiceId,
            adType: job.adType,
            productInfo: job.productInfo,
            script: job.script,
            visualStyle: job.visualStyle,
            logoUrl: job.logoUrl,
            productImageUrl: job.productImageUrl
        });
    }

    private async processUGCAdJob(jobId: string, job: any): Promise<void> {
        await processUGCJob(jobId, {
            id: job.id,
            userId: job.userId,
            faceId: job.faceId,
            voiceId: job.voiceId,
            templateCode: job.templateCode,
            productInfo: job.productInfo,
            script: job.script
        });
    }

    private async processTalkingHeadJob(jobId: string, job: any): Promise<void> {
        // TODO: Implement talking head generation
        throw new Error('Talking Head processing not yet implemented');
    }
}

// Export singleton instance
export const generationService = new GenerationService();
