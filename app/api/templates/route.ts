import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export async function POST(req: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { name, thumbnailUrl, font, textColor, backgroundColor, styleConfig, isPublic, category } = await req.json();

        // Check if user is admin if they are trying to make it public
        // Assuming we have user ID in session, need to fetch user role
        const user = await prisma.user.findUnique({
            where: { email: session.user.email }
        });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        let publicTemplate = false;
        if (isPublic) {
            if (user.role === 'ADMIN') {
                publicTemplate = true;
            } else {
                // Non-admin cannot create public templates
                publicTemplate = false;
            }
        }

        const template = await prisma.template.create({
            data: {
                name,
                thumbnailUrl,
                font,
                textColor,
                backgroundColor,
                styleConfig: styleConfig || {},
                isPublic: publicTemplate,
                userId: user.id, // Always link creation to user
                category
            },
        });

        return NextResponse.json(template);
    } catch (error) {
        console.error("Error creating template:", error);
        return NextResponse.json({ error: "Failed to create template" }, { status: 500 });
    }
}

export async function GET(req: NextRequest) {
    try {
        const session = await auth();
        const userEmail = session?.user?.email;

        let whereClause: any = { isPublic: true };

        // If logged in, also fetch user's private templates
        if (userEmail) {
            const user = await prisma.user.findUnique({ where: { email: userEmail } });
            if (user) {
                whereClause = {
                    OR: [
                        { isPublic: true },
                        { userId: user.id }
                    ]
                };
            }
        }

        const templates = await prisma.template.findMany({
            where: whereClause,
            orderBy: { createdAt: 'desc' }
        });

        return NextResponse.json(templates);
    } catch (error) {
        console.error("Error fetching templates:", error);
        return NextResponse.json({ error: "Failed to fetch templates" }, { status: 500 });
    }
}
