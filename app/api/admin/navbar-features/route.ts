import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await auth();
    
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const features = await prisma.navbarFeature.findMany({
      orderBy: { order: 'asc' }
    });

    return NextResponse.json({ features });
  } catch (error: any) {
    console.error("Error fetching navbar features:", error);
    return NextResponse.json(
      { error: "Failed to fetch navbar features" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { features } = await req.json();

    await prisma.$transaction(
      features.map((feature: any) =>
        prisma.navbarFeature.upsert({
          where: { key: feature.key },
          update: {
            isEnabled: feature.isEnabled,
            isVisible: feature.isVisible,
            order: feature.order
          },
          create: {
            key: feature.key,
            title: feature.title,
            isEnabled: feature.isEnabled,
            isVisible: feature.isVisible,
            order: feature.order
          }
        })
      )
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error updating navbar features:", error);
    return NextResponse.json(
      { error: "Failed to update navbar features" },
      { status: 500 }
    );
  }
}
