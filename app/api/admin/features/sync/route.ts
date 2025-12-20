import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { FEATURE_DEFINITIONS } from "@/data/featureRegistry";
import type { FeatureDefinition } from "@/data/featureRegistry";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await prisma.$transaction(
      FEATURE_DEFINITIONS.map((def: FeatureDefinition) =>
        prisma.feature.upsert({
          where: { key: def.key },
          update: {
            name: def.name,
            description: def.description,
            category: def.category,
            isExperimental: def.isExperimental || false,
            baseCreditCost: def.creditCost || 0,
            isGpuIntensive: def.isGpuIntensive || false,
            tooltip: def.tooltip || null,
          },
          create: {
            key: def.key,
            name: def.name,
            description: def.description,
            category: def.category,
            isExperimental: def.isExperimental || false,
            baseCreditCost: def.creditCost || 0,
            isGpuIntensive: def.isGpuIntensive || false,
            tooltip: def.tooltip || null,
          },
        })
      )
    );

    return NextResponse.json({ success: true, synced: FEATURE_DEFINITIONS.length });
  } catch (error: any) {
    console.error("Error syncing features:", error);
    return NextResponse.json({ error: "Failed to sync features" }, { status: 500 });
  }
}
