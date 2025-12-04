import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
    try {
        const settings = await prisma.appSettings.findFirst({
            select: {
                enableGoogleLogin: true
            }
        });

        return NextResponse.json({
            enableGoogleLogin: settings?.enableGoogleLogin ?? true
        });
    } catch (error) {
        console.error("Error fetching Google login settings:", error);
        // Default to true if there's an error
        return NextResponse.json({ enableGoogleLogin: true });
    }
}
