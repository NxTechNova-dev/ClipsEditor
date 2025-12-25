import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { executePipelineStep } from '@/lib/pipelines/runner';
import { saveToLocalStorage } from '@/lib/storage/local-upload';

/**
 * POST /api/transcribe
 * 
 * Trigger on-demand transcription for a video that doesn't have captions.
 * Uses the default transcription model from AppSettings.
 */
export async function POST(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const userId = session.user.id;

        const { videoId, clipId } = await req.json();

        if (!videoId && !clipId) {
            return NextResponse.json({ error: 'videoId or clipId required' }, { status: 400 });
        }

        // Find the video or clip
        let video;
        let videoUrl: string;
        let targetId: string;
        let isClip = false;

        if (clipId) {
            const clip = await prisma.clip.findUnique({
                where: { id: clipId },
                include: { video: true }
            });

            if (!clip || clip.video.userId !== userId) {
                return NextResponse.json({ error: 'Clip not found' }, { status: 404 });
            }

            // Check if clip already has transcription
            if (clip.wordTimestampUrl) {
                return NextResponse.json({
                    success: true,
                    message: 'Clip already has transcription',
                    wordTimestampUrl: clip.wordTimestampUrl
                });
            }

            videoUrl = clip.url;
            targetId = clipId;
            isClip = true;
        } else {
            video = await prisma.video.findUnique({
                where: { id: videoId }
            });

            if (!video || video.userId !== userId) {
                return NextResponse.json({ error: 'Video not found' }, { status: 404 });
            }

            // Check if video already has transcription
            if (video.wordTimestampUrl) {
                return NextResponse.json({
                    success: true,
                    message: 'Video already has transcription',
                    wordTimestampUrl: video.wordTimestampUrl
                });
            }

            videoUrl = video.originalUrl;
            targetId = videoId;
        }

        console.log(`[Transcribe API] Starting transcription for ${isClip ? 'clip' : 'video'}: ${targetId}`);

        // Execute the transcription step
        const transcriptResult = await executePipelineStep('LONG_TO_SHORT', 'transcription', {
            audioUrl: videoUrl,
            wordTimestamps: true
        });

        if (!transcriptResult) {
            throw new Error('Transcription failed - no result returned');
        }

        console.log(`[Transcribe API] Transcription complete, saving...`);

        // Save transcript to storage
        const jsonFileName = `transcript-${targetId}-${Date.now()}.json`;
        const jsonUrl = await saveToLocalStorage(JSON.stringify(transcriptResult), jsonFileName, 'transcripts');

        // Detect language from result
        const detectedLanguage = transcriptResult.language || transcriptResult.detected_language || 'en';
        const rtlLanguages = ['ar', 'ur', 'he', 'fa', 'ps', 'ku', 'sd', 'yi'];
        const textDirection = rtlLanguages.includes(detectedLanguage) ? 'rtl' : 'ltr';

        // Update the database record
        if (isClip) {
            await prisma.clip.update({
                where: { id: targetId },
                data: {
                    wordTimestampUrl: jsonUrl,
                    subtitleUrl: jsonUrl,
                    withCaptions: true,
                    language: detectedLanguage,
                    textDirection: textDirection
                } as any
            });
        } else {
            await prisma.video.update({
                where: { id: targetId },
                data: {
                    wordTimestampUrl: jsonUrl,
                    subtitleUrl: jsonUrl,
                    hasWordTimestamps: true,
                    withCaptions: true,
                    language: detectedLanguage,
                    textDirection: textDirection
                } as any
            });
        }

        console.log(`[Transcribe API] Saved transcription to: ${jsonUrl}`);

        return NextResponse.json({
            success: true,
            message: 'Transcription complete',
            wordTimestampUrl: jsonUrl,
            language: detectedLanguage,
            textDirection: textDirection
        });

    } catch (error: any) {
        console.error('[Transcribe API] Error:', error);
        return NextResponse.json(
            { error: error.message || 'Transcription failed' },
            { status: 500 }
        );
    }
}
