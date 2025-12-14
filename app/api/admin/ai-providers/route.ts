import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

// GET: List all providers
export async function GET() {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const providers = await prisma.aiProvider.findMany({
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json({ success: true, data: providers });
    } catch (error) {
        console.error("[AI_PROVIDERS_GET]", error);
        return NextResponse.json({ error: "Internal Error" }, { status: 500 });
    }
}

// POST: Create a new provider
export async function POST(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await req.json();
        const { name, slug, apiKey, baseUrl, models, isActive } = body;

        // Simple validation
        if (!name || !slug || !apiKey) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const provider = await prisma.aiProvider.create({
            data: {
                name,
                slug,
                apiKey,
                baseUrl,
                models: models || [],
                isActive: isActive ?? true,
            },
        });

        return NextResponse.json({ success: true, data: provider });
    } catch (error) {
        console.error("[AI_PROVIDERS_POST]", error);
        return NextResponse.json({ error: "Internal Error" }, { status: 500 });
    }
}

// PUT: Update a provider
export async function PUT(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await req.json();
        const { id, name, slug, apiKey, baseUrl, models, isActive } = body;

        if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

        const provider = await prisma.aiProvider.update({
            where: { id },
            data: {
                name,
                slug,
                apiKey,
                baseUrl,
                models,
                isActive,
            },
        });

        return NextResponse.json({ success: true, data: provider });
    } catch (error) {
        console.error("[AI_PROVIDERS_PUT]", error);
        return NextResponse.json({ error: "Internal Error" }, { status: 500 });
    }
}

// DELETE: Delete a provider
export async function DELETE(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

        await prisma.aiProvider.delete({
            where: { id },
        });

        return NextResponse.json({ success: true, message: "Deleted" });
    } catch (error) {
        console.error("[AI_PROVIDERS_DELETE]", error);
        return NextResponse.json({ error: "Internal Error" }, { status: 500 });
    }
}
