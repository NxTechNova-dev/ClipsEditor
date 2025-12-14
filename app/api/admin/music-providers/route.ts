import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { Role, PrismaClient } from "@prisma/client";

// WORKAROUND: Force new client instantiation to ensure schema updates are picked up in dev mode
// after a hot reload. This prevents "undefined" model errors.
const prisma = new PrismaClient();

export async function GET(req: NextRequest) {
    try {
        const session = await auth();
        if (session?.user?.role !== Role.ADMIN) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const providers = await prisma.musicProvider.findMany({
            orderBy: { createdAt: 'asc' }
        });

        return NextResponse.json({ success: true, data: providers });
    } catch (error) {
        console.error("Failed to fetch music providers:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const session = await auth();
        if (session?.user?.role !== Role.ADMIN) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await req.json();
        const { id, name, type, apiKey, clientId, clientSecret, baseUrl, isActive, slug } = body;

        if (id) {
            // Update
            const provider = await prisma.musicProvider.update({
                where: { id },
                data: {
                    name,
                    type,
                    apiKey: apiKey || undefined, // Only update if provided (handled by frontend logic usually, but here blunt)
                    clientId: clientId || undefined,
                    clientSecret: clientSecret || undefined,
                    baseUrl,
                    isActive,
                    slug
                }
            });
            return NextResponse.json({ success: true, data: provider });
        } else {
            // Create
            const provider = await prisma.musicProvider.create({
                data: {
                    name,
                    slug: slug || name.toLowerCase().replace(/\s+/g, '-'),
                    type,
                    apiKey,
                    clientId,
                    clientSecret,
                    baseUrl,
                    isActive: isActive !== false
                }
            });
            return NextResponse.json({ success: true, data: provider });
        }
    } catch (error) {
        console.error("Failed to save music provider:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
