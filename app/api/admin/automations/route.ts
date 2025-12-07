import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// GET: List all automation rules
export async function GET() {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const rules = await prisma.automationRule.findMany({
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(rules);
    } catch (error) {
        console.error("[AUTOMATIONS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// POST: Create a new rule
export async function POST(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { name, triggerType, actionType, config, isActive } = body;

        if (!name || !triggerType || !actionType) {
            return new NextResponse("Missing fields", { status: 400 });
        }

        const rule = await prisma.automationRule.create({
            data: {
                name,
                triggerType,
                actionType,
                config: config || {},
                isActive: isActive ?? true
            },
        });

        return NextResponse.json(rule);
    } catch (error) {
        console.error("[AUTOMATIONS_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// PUT: Update a rule
export async function PUT(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { id, name, triggerType, actionType, config, isActive } = body;

        if (!id) return new NextResponse("ID required", { status: 400 });

        const rule = await prisma.automationRule.update({
            where: { id },
            data: {
                name,
                triggerType,
                actionType,
                config,
                isActive,
            },
        });

        return NextResponse.json(rule);
    } catch (error) {
        console.error("[AUTOMATIONS_PUT]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// DELETE: Delete a rule
export async function DELETE(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) return new NextResponse("ID required", { status: 400 });

        await prisma.automationRule.delete({
            where: { id },
        });

        return new NextResponse("Deleted", { status: 200 });
    } catch (error) {
        console.error("[AUTOMATIONS_DELETE]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
