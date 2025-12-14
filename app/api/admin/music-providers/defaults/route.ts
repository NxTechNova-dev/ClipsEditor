
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();
const prismaAny = prisma as any;

export async function GET(req: NextRequest) {
    try {
        const session = await auth();
        // Allow users to read defaults too (for the UI)
        if (!session?.user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const settings = await prismaAny.appSettings.findFirst({
            select: {
                defaultStockMusicProviderId: true,
                defaultAiMusicProviderId: true
            }
        });

        // Fetch provider details if defaults are set
        let stockProvider = null;
        let aiProvider = null;

        if (settings?.defaultStockMusicProviderId) {
            stockProvider = await prismaAny.musicProvider.findUnique({
                where: { slug: settings.defaultStockMusicProviderId }
            });
        }
        if (settings?.defaultAiMusicProviderId) {
            aiProvider = await prismaAny.musicProvider.findUnique({
                where: { slug: settings.defaultAiMusicProviderId }
            });
        }

        return NextResponse.json({
            success: true,
            data: {
                ...settings,
                stockProviderName: stockProvider?.name || settings?.defaultStockMusicProviderId,
                aiProviderName: aiProvider?.name || settings?.defaultAiMusicProviderId,
                stockProviderBaseUrl: stockProvider?.baseUrl,
                aiProviderBaseUrl: aiProvider?.baseUrl
            }
        });
    } catch (error) {
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const session = await auth();
        if (session?.user?.role !== Role.ADMIN) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await req.json();
        const { defaultStockMusicProviderId, defaultAiMusicProviderId } = body;

        // Upsert settings
        const existing = await prismaAny.appSettings.findFirst();

        let settings;
        if (existing) {
            settings = await prismaAny.appSettings.update({
                where: { id: existing.id },
                data: {
                    defaultStockMusicProviderId,
                    defaultAiMusicProviderId
                }
            });
        } else {
            // Should usually exist, but if not
            settings = await prismaAny.appSettings.create({
                data: {
                    defaultStockMusicProviderId,
                    defaultAiMusicProviderId
                }
            });
        }

        return NextResponse.json({ success: true, data: settings });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
