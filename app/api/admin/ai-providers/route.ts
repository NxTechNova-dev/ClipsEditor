import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// GET: List all providers
export async function GET() {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const providers = await prisma.aiProvider.findMany({
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(providers);
    } catch (error) {
        console.error("[AI_PROVIDERS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// POST: Create a new provider
export async function POST(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { name, slug, apiKey, baseUrl, models, isActive } = body;

        // Simple validation
        if (!name || !slug || !apiKey) {
            return new NextResponse("Missing required fields", { status: 400 });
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

        return NextResponse.json(provider);
    } catch (error) {
        console.error("[AI_PROVIDERS_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// PUT: Update a provider (not typically used for lists, but useful for single update via ID in query or similar, keeping it simple here)
// Better to have [id] route, but for now we can handle updates if ID is passed
export async function PUT(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { id, name, slug, apiKey, baseUrl, models, isActive } = body;

        if (!id) return new NextResponse("ID required", { status: 400 });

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

        return NextResponse.json(provider);
    } catch (error) {
        console.error("[AI_PROVIDERS_PUT]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// DELETE: Delete a provider
export async function DELETE(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) return new NextResponse("ID required", { status: 400 });

        await prisma.aiProvider.delete({
            where: { id },
        });

        return new NextResponse("Deleted", { status: 200 });
    } catch (error) {
        console.error("[AI_PROVIDERS_DELETE]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
