import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { storageService } from '@/lib/storage/storage.service';
import { GenerationStatus } from '@prisma/client';

const WEBHOOK_SECRET = process.env.REPLICATE_WEBHOOK_SECRET;

function verifySignature(req: Request, body: string): boolean {
    if (!WEBHOOK_SECRET) return true; // Bypass if no secret configured (dev mode without secret)

    const webhookId = req.headers.get('webhook-id');
    const webhookTimestamp = req.headers.get('webhook-timestamp');
    const webhookSignature = req.headers.get('webhook-signature');

    if (!webhookId || !webhookTimestamp || !webhookSignature) return false;

    const signedContent = `${webhookId}.${webhookTimestamp}.${body}`;
    const secretKey = WEBHOOK_SECRET.startsWith('whsec_') ? WEBHOOK_SECRET.split('_')[1] : WEBHOOK_SECRET;
    const secretBytes = Buffer.from(secretKey, 'base64');

    const computedSignature = crypto
        .createHmac('sha256', secretBytes)
        .update(signedContent)
        .digest('base64');

    const expectedSignatures = webhookSignature.split(' ').map(sig => sig.split(',')[1]);

    return expectedSignatures.some(expectedSig =>
        crypto.timingSafeEqual(
            Buffer.from(expectedSig),
            Buffer.from(computedSignature)
        )
    );
}

function formatVTT(segments: any[]) {
    return 'WEBVTT\n\n' + segments.map((s) => {
        const start = new Date(s.start * 1000).toISOString().substr(11, 12);
        const end = new Date(s.end * 1000).toISOString().substr(11, 12);
        return `${start} --> ${end}\n${s.text.trim()}`;
    }).join('\n\n');
}

export async function POST(req: NextRequest) {
    try {
        const bodyText = await req.text();

        if (!verifySignature(req, bodyText)) {
            return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
        }

        const prediction = JSON.parse(bodyText);
        console.log(`[Webhook] Received update for ${prediction.id} (${prediction.status})`);

        // Try to find GeneratedVideo first (new AI generation system)
        const generatedVideo = await prisma.generatedVideo.findFirst({
            where: {
                externalJobId: {
                    endsWith: prediction.id
                }
            }
        });

        if (generatedVideo) {
            // Handle GeneratedVideo (new system)
            await handleGeneratedVideoWebhook(generatedVideo, prediction);
            return NextResponse.json({ success: true, type: 'generated' });
        }

        // Fall back to legacy Video model (uploads/transcription)
        const video = await prisma.video.findFirst({
            where: {
                externalJobId: {
                    endsWith: prediction.id
                }
            }
        });

        if (!video) {
            console.warn(`[Webhook] No video found for job ${prediction.id}`);
            return NextResponse.json({ message: 'Video not found, ignored' }, { status: 200 }); // 200 to stop retries
        }

        // Handle legacy Video webhook (transcription etc.)
        if (prediction.status === 'succeeded') {
            const output = prediction.output;
            let vttContent = "";
            let description = video.description;

            // Handle output format variation
            // WhisperX output usually has segments
            if (output && output.segments) {
                vttContent = formatVTT(output.segments);
                // Also update description/transcript if available
                // output.segments is array of {text, start, end}
            } else if (typeof output === 'string') {
                vttContent = "WEBVTT\n\n00:00:00.000 --> 00:10:00.000\n" + output;
                description = output.substring(0, 500); // Approximate transcript
            }

            // 1. Save VTT
            let subtitleUrl = "";
            if (vttContent) {
                const buffer = Buffer.from(vttContent);
                const fileName = `captions-${video.id}.vtt`;
                const provider = await storageService.getProvider();
                // We need userId. Video has userId.
                const upload = await provider.upload(buffer, `captions/${video.userId}/${fileName}`, 'text/vtt');
                subtitleUrl = upload.url;
            }

            // 2. Save JSON (Word Timestamps)
            let wordTimestampUrl = "";
            if (output) {
                const buffer = Buffer.from(JSON.stringify(output));
                const fileName = `timestamps-${video.id}.json`;
                const provider = await storageService.getProvider();
                const upload = await provider.upload(buffer, `captions/${video.userId}/${fileName}`, 'application/json');
                wordTimestampUrl = upload.url;
            }

            await prisma.video.update({
                where: { id: video.id },
                data: {
                    status: 'completed',
                    processedAt: new Date(),
                    subtitleUrl,
                    wordTimestampUrl,
                    hasSrt: true,
                    withCaptions: true,
                    hasWordTimestamps: true,
                    description: description
                }
            });
            console.log(`[Webhook] Video ${video.id} marked completed`);

        } else if (prediction.status === 'failed' || prediction.status === 'canceled') {
            await prisma.video.update({
                where: { id: video.id },
                data: {
                    status: 'failed',
                    error: prediction.error?.toString() || "Processing Failed (Webhook)"
                }
            });
            console.log(`[Webhook] Video ${video.id} marked failed`);
        }

        return NextResponse.json({ success: true, type: 'video' });

    } catch (error: any) {
        console.error('[Webhook] Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

/**
 * Handle webhook for GeneratedVideo (new AI content system)
 */
async function handleGeneratedVideoWebhook(job: any, prediction: any): Promise<void> {
    switch (prediction.status) {
        case 'starting':
            await prisma.generatedVideo.update({
                where: { id: job.id },
                data: {
                    status: GenerationStatus.PROCESSING,
                    currentStep: 'AI model initializing...',
                    progress: Math.max(job.progress, 10)
                }
            });
            break;

        case 'processing':
            // Parse logs for progress hints
            const progress = parseProgressFromLogs(prediction.logs, job.progress);
            await prisma.generatedVideo.update({
                where: { id: job.id },
                data: {
                    currentStep: 'Processing...',
                    progress
                }
            });
            break;

        case 'succeeded':
            // Store the output in generatedAssets
            const existingAssets = (job.generatedAssets as any) || {};
            const updatedAssets = {
                ...existingAssets,
                lastOutput: prediction.output,
                predictTime: prediction.metrics?.predict_time
            };

            await prisma.generatedVideo.update({
                where: { id: job.id },
                data: {
                    generatedAssets: updatedAssets,
                    currentStep: 'Step completed',
                    progress: Math.min(job.progress + 20, 95)
                }
            });
            console.log('[Webhook] GeneratedVideo step succeeded:', job.id);
            break;

        case 'failed':
            await prisma.generatedVideo.update({
                where: { id: job.id },
                data: {
                    status: GenerationStatus.FAILED,
                    error: prediction.error || 'Replicate prediction failed',
                    completedAt: new Date()
                }
            });
            console.error('[Webhook] GeneratedVideo failed:', job.id, prediction.error);
            break;

        case 'canceled':
            await prisma.generatedVideo.update({
                where: { id: job.id },
                data: {
                    status: GenerationStatus.CANCELLED,
                    completedAt: new Date()
                }
            });
            break;
    }
}

/**
 * Parse Replicate logs to estimate progress percentage
 */
function parseProgressFromLogs(logs: string, currentProgress: number): number {
    if (!logs) return currentProgress;

    // Look for percentage patterns in logs
    const percentMatch = logs.match(/(\d{1,3})%/);
    if (percentMatch) {
        const parsed = parseInt(percentMatch[1], 10);
        if (parsed > currentProgress && parsed <= 100) {
            return Math.min(parsed, 90); // Cap at 90% until truly complete
        }
    }

    // Look for step indicators
    if (logs.includes('Generating audio') || logs.includes('synthesizing')) {
        return Math.max(currentProgress, 30);
    }
    if (logs.includes('Generating image') || logs.includes('rendering')) {
        return Math.max(currentProgress, 50);
    }
    if (logs.includes('Composing') || logs.includes('encoding')) {
        return Math.max(currentProgress, 70);
    }

    return currentProgress;
}

