import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// GET: List all testimonials
export async function GET() {
    try {
        const testimonials = await prisma.testimonial.findMany({
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(testimonials);
    } catch (error) {
        console.error("[TESTIMONIALS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// POST: Create a new testimonial
export async function POST(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { name, role, company, quote, avatarUrl, rating, isActive } = body;

        if (!name || !quote) {
            return new NextResponse("Missing required fields", { status: 400 });
        }

        const testimonial = await prisma.testimonial.create({
            data: {
                name,
                role,
                company,
                quote,
                avatarUrl,
                rating: rating || 5,
                isActive: isActive ?? true,
            },
        });

        return NextResponse.json(testimonial);
    } catch (error) {
        console.error("[TESTIMONIALS_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// PUT: Update a testimonial
export async function PUT(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { id, name, role, company, quote, avatarUrl, rating, isActive } = body;

        if (!id) return new NextResponse("ID required", { status: 400 });

        const testimonial = await prisma.testimonial.update({
            where: { id },
            data: {
                name,
                role,
                company,
                quote,
                avatarUrl,
                rating,
                isActive,
            },
        });

        return NextResponse.json(testimonial);
    } catch (error) {
        console.error("[TESTIMONIALS_PUT]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// DELETE: Delete a testimonial
export async function DELETE(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) return new NextResponse("ID required", { status: 400 });

        await prisma.testimonial.delete({
            where: { id },
        });

        return new NextResponse("Deleted", { status: 200 });
    } catch (error) {
        console.error("[TESTIMONIALS_DELETE]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
