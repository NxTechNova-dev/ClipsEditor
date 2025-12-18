
import { NextResponse } from "next/server";
import { auth } from "@/auth"; // Assuming auth setup
import { prisma } from "@/lib/prisma"; // Assuming prisma client setup

export async function GET(req: Request) {
    try {
        const session = await auth();
        // Verify Admin
        // if (session?.user?.role !== "ADMIN") return new NextResponse("Unauthorized", { status: 401 });

        const config = await (prisma as any).systemConfig.findUnique({
            where: { key: "GLOBAL_CONFIG" },
        });

        return NextResponse.json(config || {});
    } catch (error) {
        console.error("[ADMIN_CONFIG_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const session = await auth();
        // if (session?.user?.role !== "ADMIN") return new NextResponse("Unauthorized", { status: 401 });

        const body = await req.json();

        // Upsert Config
        const config = await (prisma as any).systemConfig.upsert({
            where: { key: "GLOBAL_CONFIG" },
            update: {
                providerStockVideo: body.providerStockVideo,
                providerStockMusic: body.providerStockMusic,
                providerTranscription: body.providerTranscription,
                providerVideoGen: body.providerVideoGen,
                // ... mappings
            },
            create: {
                key: "GLOBAL_CONFIG",
                providerStockVideo: body.providerStockVideo,
                // ... mappings
            },
        });

        return NextResponse.json(config);
    } catch (error) {
        console.error("[ADMIN_CONFIG_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
