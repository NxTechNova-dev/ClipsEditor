import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { storageService } from '@/lib/storage/storage.service';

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

        // Find associated video by externalJobId
        // In DB we store "REPLICATE:{id}" or just "{id}"?
        // runner.ts stores "REPLICATE:{id}" or "FAL:{id}"
        // But prediction.id is just the ID.
        // We'll search for contains or endsWith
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
                    status: 'completed', // Using lowercase 'completed' to match existing? Schema enum is standard string?
                    // Original route used 'completed' (lowercase) or 'PROCESSING'?
                    // Video.status is String, usually uppercase conventions but code used 'completed'.
                    // Let's check schema/existing usage. app/api/videos/route.ts creates 'QUEUED', 'UPLOADING'.
                    // Polling route sets 'completed' (lowercase) in line 91.
                    // We will stick to 'completed'.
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
        } else {
            // 'starting', 'processing'
            // Update status if needed
            // await prisma.video.update({ where: { id: video.id }, data: { status: 'PROCESSING' } });
        }

        return NextResponse.json({ success: true });

    } catch (error: any) {
        console.error('[Webhook] Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
