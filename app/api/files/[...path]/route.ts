import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";

// Storage base path - use /app/storage for Railway volume
const STORAGE_BASE = process.env.STORAGE_PATH || (process.env.NODE_ENV === 'production' ? '/app/storage' : path.join(process.cwd(), 'public', 'storage'));

// Serve files from /app/storage/[...path]
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ path: string[] }> }
) {
    try {
        const { path: pathSegments } = await params;

        if (!pathSegments || pathSegments.length === 0) {
            return NextResponse.json({ error: "Path required" }, { status: 400 });
        }

        // Join path segments and sanitize
        const relativePath = pathSegments.join('/');
        const sanitizedPath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
        const filePath = path.join(STORAGE_BASE, sanitizedPath);

        console.log(`[Files] Serving: ${filePath}`);

        // Security: ensure path is within STORAGE_BASE
        if (!filePath.startsWith(STORAGE_BASE)) {
            return NextResponse.json({ error: "Invalid path" }, { status: 403 });
        }

        // Check if file exists
        if (!fs.existsSync(filePath)) {
            console.warn(`[Files] File not found: ${filePath}`);
            return NextResponse.json({ error: "File not found" }, { status: 404 });
        }

        // Read file
        const buffer = fs.readFileSync(filePath);

        // Determine content type
        const ext = path.extname(filePath).toLowerCase();
        const mimeTypes: Record<string, string> = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.gif': 'image/gif',
            '.webp': 'image/webp',
            '.mp4': 'video/mp4',
            '.webm': 'video/webm',
            '.mov': 'video/quicktime',
            '.mp3': 'audio/mpeg',
            '.wav': 'audio/wav',
            '.m4a': 'audio/mp4',
        };
        const contentType = mimeTypes[ext] || 'application/octet-stream';

        // Return file with proper headers
        return new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                'Content-Type': contentType,
                'Content-Length': buffer.length.toString(),
                'Cache-Control': 'public, max-age=31536000, immutable',
            },
        });

    } catch (error: any) {
        console.error("[Files GET]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
