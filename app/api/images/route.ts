import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import path from "path";
import fs from "fs";

// Storage base path - use /app/storage for Railway volume
const STORAGE_BASE = process.env.STORAGE_PATH || (process.env.NODE_ENV === 'production' ? '/app/storage' : path.join(process.cwd(), 'public', 'storage'));

// GET - Fetch user's images
export async function GET(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const images = await prisma.image.findMany({
            where: { userId: session.user.id },
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json({ images });
    } catch (error: any) {
        console.error("[API Images GET]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// POST - Upload a new image
export async function POST(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const formData = await req.formData();
        const file = formData.get("file") as File;
        const category = (formData.get("category") as string) || "general";

        if (!file) {
            return NextResponse.json({ error: "No file provided" }, { status: 400 });
        }

        // Validate file type
        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowedTypes.includes(file.type)) {
            return NextResponse.json({ error: "Invalid file type. Allowed: JPEG, PNG, WebP, GIF" }, { status: 400 });
        }

        // Max size 10MB
        if (file.size > 10 * 1024 * 1024) {
            return NextResponse.json({ error: "File size exceeds 10MB limit" }, { status: 400 });
        }

        // Create storage directory at /app/storage/images
        const storageDir = path.join(STORAGE_BASE, "images");
        if (!fs.existsSync(storageDir)) {
            fs.mkdirSync(storageDir, { recursive: true });
        }

        // Generate unique filename
        const timestamp = Date.now();
        const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
        const filename = `${session.user.id}_${timestamp}_${safeName}`;
        const filePath = path.join(storageDir, filename);

        // Save file
        const buffer = Buffer.from(await file.arrayBuffer());
        fs.writeFileSync(filePath, buffer);

        console.log(`[Images] Saved to: ${filePath}`);

        // Public URL - served via API route
        const publicUrl = `/api/files/images/${filename}`;

        // Save to database
        const image = await prisma.image.create({
            data: {
                userId: session.user.id,
                title: file.name,
                filename,
                url: publicUrl,
                path: `images/${filename}`,
                mimeType: file.type,
                size: file.size,
                category,
            },
        });

        return NextResponse.json({
            success: true,
            image: {
                id: image.id,
                url: publicUrl,
                filename: image.filename,
            },
        });

    } catch (error: any) {
        console.error("[API Images POST]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// DELETE - Delete an image
export async function DELETE(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) {
            return NextResponse.json({ error: "Image ID required" }, { status: 400 });
        }

        // Find the image
        const image = await prisma.image.findUnique({ where: { id } });
        if (!image) {
            return NextResponse.json({ error: "Image not found" }, { status: 404 });
        }

        // Verify ownership
        if (image.userId !== session.user.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
        }

        // Delete from filesystem
        const filePath = path.join(STORAGE_BASE, image.path);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log(`[Images] Deleted file: ${filePath}`);
        }

        // Delete from database
        await prisma.image.delete({ where: { id } });

        return NextResponse.json({ success: true });

    } catch (error: any) {
        console.error("[API Images DELETE]", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
