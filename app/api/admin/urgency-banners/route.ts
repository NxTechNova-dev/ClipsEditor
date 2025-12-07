import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// GET: List all Urgency Banners
export async function GET() {
    try {
        const banners = await prisma.urgencyBanner.findMany({
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(banners);
    } catch (error) {
        console.error("[BANNERS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// POST: Create a new Urgency Banner
export async function POST(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { title, text, link, btnText, startDate, endDate, isActive } = body;

        if (!text || !title) {
            return new NextResponse("Missing required text or title", { status: 400 });
        }

        const banner = await prisma.urgencyBanner.create({
            data: {
                title,
                text,
                link,
                btnText,
                startDate: startDate ? new Date(startDate) : null,
                endDate: endDate ? new Date(endDate) : null,
                isActive: isActive ?? true,
            },
        });

        return NextResponse.json(banner);
    } catch (error) {
        console.error("[BANNERS_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// PUT: Update an Urgency Banner
export async function PUT(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { id, title, text, link, btnText, startDate, endDate, isActive } = body;

        if (!id) return new NextResponse("ID required", { status: 400 });

        const banner = await prisma.urgencyBanner.update({
            where: { id },
            data: {
                title,
                text,
                link,
                btnText,
                startDate: startDate ? new Date(startDate) : null,
                endDate: endDate ? new Date(endDate) : null,
                isActive,
            },
        });

        return NextResponse.json(banner);
    } catch (error) {
        console.error("[BANNERS_PUT]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// DELETE: Delete an Urgency Banner
export async function DELETE(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) return new NextResponse("ID required", { status: 400 });

        await prisma.urgencyBanner.delete({
            where: { id },
        });

        return new NextResponse("Deleted", { status: 200 });
    } catch (error) {
        console.error("[BANNERS_DELETE]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
