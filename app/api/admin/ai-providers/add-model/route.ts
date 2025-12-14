import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const schema = z.object({
    providerId: z.string().min(1),
    modelId: z.string().min(1),
    modelName: z.string().optional()
});

export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (session?.user?.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const result = schema.safeParse(body);
        if (!result.success) {
            return NextResponse.json({ error: 'Invalid input', details: result.error.format() }, { status: 400 });
        }

        const { providerId, modelId, modelName } = result.data;

        // Fetch current provider
        const provider = await prisma.aiProvider.findUnique({
            where: { id: providerId }
        });

        if (!provider) {
            return NextResponse.json({ error: 'Provider not found' }, { status: 404 });
        }

        // Parse models (ensure it's an array)
        let currentModels = Array.isArray(provider.models) ? provider.models : [];

        // Check for duplicates
        const exists = currentModels.some((m: any) => m.id === modelId);
        if (exists) {
            return NextResponse.json({ error: 'Model ID already exists for this provider' }, { status: 409 });
        }

        // Add new model
        const newModel = {
            id: modelId,
            name: modelName || modelId,
            contextWindow: 0,
            costMultipler: 1,
            category: 'TEXT', // Defaulting to TEXT, likely need to be passed in or "infer" from provider? 
            // For now, let's keep it simple or maybe 'TEXT' is safe default for "pipelines" which are mostly LLM. 
            // BUT wait, pipelines use Voice/Image too. 
            // The Dialog in `AdminPipelinesPage` only asks for ID/Name.
            // We should default to "TEXT" but allow updating later via the main AI Providers UI.
            isActive: true,
            // Custom field to track creation source
            addedAt: new Date().toISOString()
        };

        const updatedModels = [...currentModels, newModel];

        await prisma.aiProvider.update({
            where: { id: providerId },
            data: { models: updatedModels }
        });

        return NextResponse.json({ success: true, data: newModel });

    } catch (error) {
        console.error('Add model error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
