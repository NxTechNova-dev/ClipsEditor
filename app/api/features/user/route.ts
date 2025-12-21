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

    // Check for admin role FIRST - this is the only check that matters for admins
    const userRecord = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    // ===== HARDCODED ADMIN BYPASS =====
    // If user is ADMIN, give them EVERYTHING. No database queries needed.
    if (userRecord?.role === 'ADMIN') {
      console.log('✅ ADMIN ROLE DETECTED - BYPASSING ALL FEATURE GATES');

      // Hardcoded list of ALL features - no database dependency
      const adminFeatures = [
        'ai_clip_generation',
        'short_to_short',
        'faceless_video',
        'direct_publishing',
        'schedule_publishing',
        'analytics_dashboard',
        'templates_library',
        'storage_management',
        'social_accounts',
        'auto_broll',
        'api_access',
        'priority_support',
        'smart_cropping',
        'auto_captions',
        'framing_preserve_frame',  // YOUR LOCKED FEATURE
        'framing_smart',            // YOUR LOCKED FEATURE
        'framing_auto_focus',
        'custom_branding',
        'team_collaboration',
        'white_label',
        'custom_integrations'
      ].map(key => ({
        key: key as FeatureKey,
        enabled: true
      }));

      console.log('✅ Returning', adminFeatures.length, 'features as enabled for ADMIN');
      return NextResponse.json({ features: adminFeatures });
    }

    // ===== NON-ADMIN CODE BELOW =====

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

    // For lifetime plan users (non-admin)
    const isLifetime = subscription?.subscriptionPlan?.id === 'lifetime';
    if (isLifetime) {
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
