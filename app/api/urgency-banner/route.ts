import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const banner = await prisma.urgencyBanner.findFirst({
            where: {
                isActive: true,
                OR: [
                    { startDate: null },
                    { startDate: { lte: new Date() } }
                ],
                AND: [
                    {
                        OR: [
                            { endDate: null },
                            { endDate: { gte: new Date() } }
                        ]
                    }
                ]
            },
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json(banner || null);
    } catch (error) {
        console.error("[PUBLIC_BANNER_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
