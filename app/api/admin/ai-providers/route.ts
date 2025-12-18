import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// GET: List all providers
export async function GET() {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        let providers: any[] = [];
        try {
            providers = await prisma.aiProvider.findMany({
                orderBy: { createdAt: "desc" },
            });
        } catch (dbError) {
            console.warn("DB unreachable, using fallback provider");
            providers = [];
        }

        if (!providers || providers.length === 0) {
            providers = [
                {
                    id: 'FAL_AI',
                    slug: 'fal-ai',
                    name: 'Fal.ai (Serverless)',
                    description: 'Fastest inference for diffusion and audio models.',
                    baseUrl: 'https://queue.fal.run',
                    apiKey: 'configured-in-env',
                    models: [
                        { id: 'fal-ai/flux/schnell', name: 'Flux Schnell' },
                        { id: 'fal-ai/fast-sdxl', name: 'SDXL Lightning' },
                        { id: 'fal-ai/fast-whisper', name: 'Whisper V3' }
                    ],
                    isActive: true,
                    createdAt: new Date(),
                    updatedAt: new Date()
                },
                {
                    id: 'OPENROUTER',
                    slug: 'openrouter',
                    name: 'OpenRouter (LLM)',
                    description: 'Unified interface for LLMs.',
                    baseUrl: 'https://openrouter.ai/api/v1',
                    apiKey: 'configured-in-env',
                    models: [
                        { id: 'google/gemini-2.0-flash-exp:free', name: 'Gemini 2.0 Flash (Free)' },
                        { id: 'openai/gpt-4o', name: 'GPT-4o' },
                        { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet' }
                    ],
                    isActive: true,
                    createdAt: new Date(),
                    updatedAt: new Date()
                }
            ];
        }

        return NextResponse.json({ success: true, data: providers });
    } catch (error) {
        console.error("[AI_PROVIDERS_GET]", error);
        // Even on critical error, try to return something useful for admin
        return NextResponse.json({ success: true, data: [] });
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
