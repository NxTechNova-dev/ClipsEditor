import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// GET: List all discounts
export async function GET() {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const discounts = await prisma.discount.findMany({
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(discounts);
    } catch (error) {
        console.error("[DISCOUNTS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// POST: Create a new discount
export async function POST(req: Request) {
    try {
        const session = await auth();
        if (session?.user?.role !== Role.ADMIN) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const body = await req.json();
        const {
            code,
            type,
            scope,
            value,
            validFrom,
            validUntil,
            maxUses,
            planId,
            planInterval,
            isPublic,
            isActive
        } = body;

        if (!code) return new NextResponse("Code is required", { status: 400 });

        const existing = await prisma.discount.findUnique({ where: { code } });
        if (existing) {
            return new NextResponse("Code already exists", { status: 400 });
        }

        const discount = await prisma.discount.create({
            data: {
                code,
                type,
                scope,
                value: Number(value),
                validFrom: validFrom ? new Date(validFrom) : null,
                validUntil: validUntil ? new Date(validUntil) : null,
                maxUses: maxUses ? Number(maxUses) : null,
                planId: planId || null,
                planInterval: planInterval || null,
                isPublic: isPublic ?? false,
                isActive: isActive ?? true,
            },
        });

        return NextResponse.json(discount);
    } catch (error) {
        console.error("[DISCOUNTS_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// PUT: Update a discount
// PUT: Update a discount
export async function PUT(req: Request) {
    try {
        const session = await auth();
        if (session?.user?.role !== Role.ADMIN) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const body = await req.json();
        const {
            id,
            code,
            type,
            scope,
            value,
            validFrom,
            validUntil,
            maxUses,
            planId,
            planInterval,
            isPublic,
            isActive
        } = body;

        if (!id) return new NextResponse("ID required", { status: 400 });

        const discount = await prisma.discount.update({
            where: { id },
            data: {
                code,
                type,
                scope,
                value: Number(value),
                validFrom: validFrom ? new Date(validFrom) : null,
                validUntil: validUntil ? new Date(validUntil) : null,
                maxUses: maxUses ? Number(maxUses) : null,
                planId: planId || null,
                planInterval: planInterval || null,
                isPublic,
                isActive,
            },
        });

        return NextResponse.json(discount);
    } catch (error) {
        console.error("[DISCOUNTS_PUT]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// DELETE: Delete a discount
export async function DELETE(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) return new NextResponse("ID required", { status: 400 });

        await prisma.discount.delete({
            where: { id },
        });

        return new NextResponse("Deleted", { status: 200 });
    } catch (error) {
        console.error("[DISCOUNTS_DELETE]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
