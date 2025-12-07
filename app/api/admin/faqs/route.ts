import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// GET: List all FAQs
export async function GET() {
    try {
        const faqs = await prisma.fAQ.findMany({
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(faqs);
    } catch (error) {
        console.error("[FAQS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// POST: Create a new FAQ
export async function POST(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { question, answer, category, isActive } = body;

        if (!question || !answer) {
            return new NextResponse("Missing required fields", { status: 400 });
        }

        const faq = await prisma.fAQ.create({
            data: {
                question,
                answer,
                category: category || "General",
                isActive: isActive ?? true,
            },
        });

        return NextResponse.json(faq);
    } catch (error) {
        console.error("[FAQS_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// PUT: Update an FAQ
export async function PUT(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();
        const { id, question, answer, category, isActive } = body;

        if (!id) return new NextResponse("ID required", { status: 400 });

        const faq = await prisma.fAQ.update({
            where: { id },
            data: {
                question,
                answer,
                category,
                isActive,
            },
        });

        return NextResponse.json(faq);
    } catch (error) {
        console.error("[FAQS_PUT]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

// DELETE: Delete an FAQ
export async function DELETE(req: Request) {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) return new NextResponse("ID required", { status: 400 });

        await prisma.fAQ.delete({
            where: { id },
        });

        return new NextResponse("Deleted", { status: 200 });
    } catch (error) {
        console.error("[FAQS_DELETE]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
