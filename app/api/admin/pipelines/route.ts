import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Config validation schema
const configSchema = z.object({
    featureKey: z.string().min(1),
    type: z.enum(['AWS_BACKEND', 'EXTERNAL_API', 'HYBRID']),
    config: z.record(z.any()), // JSON payload
});

export async function POST(request: NextRequest) {
    try {
        const session = await auth();

        // Authorization check
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { id: session.user.id }
        });

        if (user?.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
        }

        const body = await request.json();
        const result = configSchema.safeParse(body);

        if (!result.success) {
            return NextResponse.json({ error: 'Invalid input', details: result.error.format() }, { status: 400 });
        }

        const { featureKey, type, config } = result.data;

        const pipeline = await prisma.featurePipeline.upsert({
            where: { featureKey },
            update: {
                type,
                config,
            },
            create: {
                featureKey,
                type,
                config,
            }
        });

        return NextResponse.json({ success: true, data: pipeline });

    } catch (error) {
        console.error('Error saving pipeline config:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function GET(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const user = await prisma.user.findUnique({ where: { id: session.user.id } });
        if (user?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

        const searchParams = request.nextUrl.searchParams;
        const featureKey = searchParams.get('featureKey');

        if (featureKey) {
            const pipeline = await prisma.featurePipeline.findUnique({
                where: { featureKey }
            });
            return NextResponse.json({ success: true, data: pipeline || null });
        }

        // List all
        const pipelines = await prisma.featurePipeline.findMany();
        return NextResponse.json({ success: true, data: pipelines });

    } catch (error) {
        console.error('Error fetching pipelines:', error);

        // Fallback for Admin UI if DB fails
        const fallbackPipelines = [
            {
                featureKey: 'FACELESS_VIDEO',
                type: 'HYBRID',
                config: {
                    steps: [
                        { id: 'script_generation', name: 'Script Generation', source: 'EXTERNAL_API', config: { providerId: 'OPENROUTER', modelId: 'google/gemini-pro-1.5' } },
                        { id: 'voiceover_generation', name: 'Voiceover (TTS)', source: 'EXTERNAL_API', config: { providerId: 'ELEVENLABS' } },
                        { id: 'visual_generation', name: 'Visual Assets', source: 'EXTERNAL_API', config: { providerId: 'FAL_AI', modelId: 'fal-ai/flux/schnell' } },
                        { id: 'rendering', name: 'Video Rendering', source: 'BUILT_IN', config: {} }
                    ]
                }
            }
        ];
        return NextResponse.json({ success: true, data: fallbackPipelines });
    }
}
