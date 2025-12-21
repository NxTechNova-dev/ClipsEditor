import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { FeatureKey } from "@/data/featureRegistry";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ features: [] }, { status: 401 });
    }

    const userId = session.user.id;

    // Check for admin role
    const userRecord = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    // Get active subscription
    const subscription = await prisma.subscription.findFirst({
      where: {
        userId,
        OR: [
          { endDate: { gte: new Date() } },
          { endDate: null },
          { status: 'active' }
        ]
      },
      include: {
        subscriptionPlan: {
          include: {
            planFeatures: {
              include: {
                feature: true
              }
            }
          }
        },
        featureOverrides: {
          include: {
            feature: true
          }
        }
      }
    });

    // Super Admin / Lifetime Access Check
    const isAdmin = userRecord?.role === 'ADMIN';
    const isLifetime = subscription?.subscriptionPlan?.id === 'lifetime';

    if (isAdmin || isLifetime) {
      // Fetch all available features and return them as enabled
      const allFeatures = await prisma.feature.findMany();
      const features = allFeatures.map(f => ({
        key: f.key as FeatureKey,
        enabled: true
      }));
      return NextResponse.json({ features });
    }

    if (!subscription) {
      return NextResponse.json({ features: [] });
    }

    const featuresMap = new Map<string, boolean>();

    // Plan features
    for (const pf of subscription.subscriptionPlan?.planFeatures || []) {
      featuresMap.set(pf.feature.key, pf.enabled);
    }

    // Overrides take precedence
    for (const ov of subscription.featureOverrides) {
      if (ov.enabled !== null) {
        featuresMap.set(ov.feature.key, ov.enabled);
      }
    }

    const features = Array.from(featuresMap.entries()).map(([key, enabled]) => ({
      key: key as FeatureKey,
      enabled
    }));

    return NextResponse.json({ features });
  } catch (error: any) {
    console.error("Error fetching user features:", error);
    return NextResponse.json({ features: [] }, { status: 500 });
  }
}
