import { NextResponse, NextRequest } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const features = await prisma.feature.findMany({
      orderBy: [
        { category: 'asc' },
        { name: 'asc' }
      ]
    });

    return NextResponse.json({ features });
  } catch (error: any) {
    console.error("Error fetching features:", error);
    return NextResponse.json({ error: "Failed to fetch features" }, { status: 500 });
  }
}

// Update feature credit costs and settings
export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { id, baseCreditCost, creditMultiplier, isGpuIntensive, tooltip } = body;

    if (!id) {
      return NextResponse.json({ error: "Feature ID required" }, { status: 400 });
    }

    const updatedFeature = await prisma.feature.update({
      where: { id },
      data: {
        baseCreditCost: baseCreditCost ?? undefined,
        creditMultiplier: creditMultiplier ?? undefined,
        isGpuIntensive: isGpuIntensive ?? undefined,
        tooltip: tooltip ?? undefined,
      }
    });

    return NextResponse.json({ feature: updatedFeature });
  } catch (error: any) {
    console.error("Error updating feature:", error);
    return NextResponse.json({ error: "Failed to update feature" }, { status: 500 });
  }
}

// Bulk update features
export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { features } = body;

    if (!Array.isArray(features)) {
      return NextResponse.json({ error: "Features array required" }, { status: 400 });
    }

    // Update each feature
    const updates = await Promise.all(
      features.map((f: any) =>
        prisma.feature.update({
          where: { id: f.id },
          data: {
            baseCreditCost: f.baseCreditCost ?? undefined,
            creditMultiplier: f.creditMultiplier ?? undefined,
            isGpuIntensive: f.isGpuIntensive ?? undefined,
            tooltip: f.tooltip ?? undefined,
          }
        })
      )
    );

    return NextResponse.json({ updated: updates.length });
  } catch (error: any) {
    console.error("Error bulk updating features:", error);
    return NextResponse.json({ error: "Failed to bulk update features" }, { status: 500 });
  }
}
