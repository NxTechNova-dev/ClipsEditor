
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { storageService } from '@/lib/storage/storage.service';

export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const userId = session.user.id;

        const formData = await request.formData();
        const type = formData.get('type') as string; // FACE, VOICE, TEXT
        const name = formData.get('name') as string;
        const file = formData.get('file') as File | null;
        const textData = formData.get('textData') as string | null;

        if (!type || !name) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        let data: any = {};

        if (type === 'FACE' || type === 'VOICE') {
            if (!file) {
                return NextResponse.json({ error: 'File is required for Face/Voice' }, { status: 400 });
            }

            const buffer = Buffer.from(await file.arrayBuffer());
            const timestamp = Date.now();
            const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
            // Store under training/userid/type/
            const storagePath = `training/${userId}/${type.toLowerCase()}/${timestamp}-${cleanName}`;

            const provider = await storageService.getProvider();
            const uploadResult = await provider.upload(buffer, storagePath, file.type);

            data = {
                url: uploadResult.url,
                storageKey: uploadResult.key,
                originalName: file.name
            };

            // TODO: If Voice, potentially trigger Embedding generation here or later
        } else if (type === 'TEXT') {
            if (!textData) {
                return NextResponse.json({ error: 'Text data is required for Persona' }, { status: 400 });
            }
            // For now, just store the text sample. Real implementation would trigger Replicate Fine-tune.
            data = {
                sampleText: textData,
                // In future: trainingJobId: ...
            };
        } else {
            return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
        }

        const persona = await prisma.aIPersona.create({
            data: {
                userId,
                name,
                type: type as any, // Cast to enum
                data,
                status: 'READY' // Default to READY for now as we are just storing references
            }
        });

        return NextResponse.json({ success: true, persona });

    } catch (error: any) {
        console.error('AI Training API Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function GET(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const searchParams = request.nextUrl.searchParams;
        const type = searchParams.get('type');

        const where: any = { userId: session.user.id };
        if (type) where.type = type;

        const personas = await prisma.aIPersona.findMany({
            where,
            orderBy: { createdAt: 'desc' }
        });

        return NextResponse.json({ personas });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const searchParams = request.nextUrl.searchParams;
        const id = searchParams.get('id');

        if (!id) return NextResponse.json({ error: 'Missing ID' }, { status: 400 });

        // Verify ownership
        const persona = await prisma.aIPersona.findUnique({
            where: { id }
        });

        if (!persona || persona.userId !== session.user.id) {
            return NextResponse.json({ error: 'Not found' }, { status: 404 });
        }

        // TODO: Delete file from storage if exists in data.storageKey

        await prisma.aIPersona.delete({
            where: { id }
        });

        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
