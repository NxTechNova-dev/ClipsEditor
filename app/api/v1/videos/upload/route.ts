
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authenticateApiKey } from '@/lib/api-auth';
import { auth } from '@/auth';
import { storageService } from '@/lib/storage/storage.service';

/**
 * Simple Upload Route - No AI Processing
 * Just stores the file and creates a DB record with status 'UPLOADED'
 */
export async function POST(request: NextRequest) {
    try {
        // 1. Auth
        let userId = null;
        const authResult = await authenticateApiKey(request);
        if (authResult.success) {
            userId = authResult.client.userId;
        } else {
            const session = await auth();
            if (session?.user?.id) userId = session.user.id;
            else return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // 2. Input
        const formData = await request.formData();
        const file = formData.get('file') as File;
        const duration = formData.get('duration') ? parseFloat(formData.get('duration') as string) : 0;
        const width = formData.get('width') ? parseInt(formData.get('width') as string) : 0;
        const height = formData.get('height') ? parseInt(formData.get('height') as string) : 0;

        if (!file) return NextResponse.json({ error: 'Missing file' }, { status: 400 });

        // 3. Upload
        const buffer = Buffer.from(await file.arrayBuffer());
        const timestamp = Date.now();
        const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
        const storagePath = `uploads/${userId}/${timestamp}-${cleanName}`;

        const provider = await storageService.getProvider();
        const uploadResult = await provider.upload(buffer, storagePath, file.type);

        // 4. DB Record - Calculate aspect ratio from actual dimensions
        const calculatedAspectRatio = (width && height)
            ? (width > height ? '16:9' : (height > width ? '9:16' : '1:1'))
            : 'Original';

        console.log(`[Upload] Video dimensions: ${width}x${height}, Ratio calculation: width>height=${width > height}, Result: ${calculatedAspectRatio}`);

        const video = await prisma.video.create({
            data: {
                userId,
                title: file.name,
                description: `Uploaded on ${new Date().toLocaleDateString()}`,
                originalUrl: uploadResult.url,
                uploadPath: uploadResult.key,
                duration: Math.round(duration),
                fileSize: file.size,
                status: 'UPLOADED',
                aspectRatio: calculatedAspectRatio
            }
        });

        return NextResponse.json({
            success: true,
            data: {
                id: video.id,
                status: 'UPLOADED',
                url: uploadResult.url
            }
        });

    } catch (error: any) {
        console.error('Simple Upload Error:', error);
        return NextResponse.json({ error: error.message || 'Upload failed' }, { status: 500 });
    }
}
