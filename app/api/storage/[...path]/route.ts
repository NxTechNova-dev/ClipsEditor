import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getStorageBasePath } from '@/lib/storage/local-upload';

// Force dynamic rendering
export const dynamic = 'force-dynamic';

// MIME type mapping
const mimeTypes: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.json': 'application/json',
    '.txt': 'text/plain',
    '.srt': 'text/plain',
    '.vtt': 'text/vtt',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.webm': 'video/webm',
};

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ path: string[] }> }
) {
    try {
        const { path: pathSegments } = await params;
        if (!pathSegments || pathSegments.length === 0) {
            return NextResponse.json({ error: 'No path specified' }, { status: 400 });
        }

        // Sanitize path to prevent directory traversal
        const sanitizedPath = pathSegments
            .map(seg => seg.replace(/\.\./g, '').replace(/[<>:"|?*]/g, ''))
            .join('/');

        const basePath = getStorageBasePath();
        const filePath = path.join(basePath, sanitizedPath);

        console.log('[Storage API] Request for:', sanitizedPath);
        console.log('[Storage API] Base path:', basePath);
        console.log('[Storage API] Full file path:', filePath);
        console.log('[Storage API] NODE_ENV:', process.env.NODE_ENV);

        // Verify the file is within the storage directory
        const resolvedPath = path.resolve(filePath);
        const resolvedBase = path.resolve(basePath);

        if (!resolvedPath.startsWith(resolvedBase)) {
            return NextResponse.json({ error: 'Access denied' }, { status: 403 });
        }

        // Check if file exists
        if (!fs.existsSync(filePath)) {
            console.error(`[Storage API] FILE NOT FOUND: ${filePath}`);
            console.error(`[Storage API] Directory exists: ${fs.existsSync(path.dirname(filePath))}`);

            // List files in directory if it exists
            const dir = path.dirname(filePath);
            if (fs.existsSync(dir)) {
                const files = fs.readdirSync(dir).slice(0, 5);
                console.error(`[Storage API] Files in directory: ${files.join(', ')}`);
            }

            return NextResponse.json({
                error: 'File not found',
                path: sanitizedPath,
                lookedIn: filePath,
                hint: 'Transcript file may not have been saved to disk. Check if orchestrator is running locally or on production.'
            }, { status: 404 });
        }

        // Get file stats
        const stats = fs.statSync(filePath);
        if (stats.isDirectory()) {
            return NextResponse.json({ error: 'Cannot serve directory' }, { status: 400 });
        }

        // Determine content type
        const ext = path.extname(filePath).toLowerCase();
        const contentType = mimeTypes[ext] || 'application/octet-stream';

        // Read file
        const fileBuffer = fs.readFileSync(filePath);

        // Handle range requests for video streaming
        const range = request.headers.get('range');
        if (range && (contentType.startsWith('video/') || contentType.startsWith('audio/'))) {
            const parts = range.replace(/bytes=/, '').split('-');
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
            const chunkSize = end - start + 1;

            const chunk = fileBuffer.slice(start, end + 1);

            return new NextResponse(new Uint8Array(chunk), {
                status: 206,
                headers: {
                    'Content-Range': `bytes ${start}-${end}/${stats.size}`,
                    'Accept-Ranges': 'bytes',
                    'Content-Length': chunkSize.toString(),
                    'Content-Type': contentType,
                    'Cache-Control': 'public, max-age=3600',
                },
            });
        }

        // Return full file - convert Buffer to Uint8Array for NextResponse
        return new NextResponse(new Uint8Array(fileBuffer), {
            status: 200,
            headers: {
                'Content-Type': contentType,
                'Content-Length': stats.size.toString(),
                'Cache-Control': 'public, max-age=3600',
                'Content-Disposition': contentType.startsWith('video/') || contentType.startsWith('audio/')
                    ? 'inline'
                    : `attachment; filename="${path.basename(filePath)}"`,
            },
        });
    } catch (error: any) {
        console.error('[Storage API] Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
