import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";
import { FeatureKey, FEATURE_DEFINITION_MAP, FEATURE_DEFINITIONS } from "@/data/featureRegistry";
import type { FeatureDefinition } from "@/data/featureRegistry";
import { syncFeaturesToDb } from "@/lib/features/sync";

// Force this route to be treated as a server-side route, not Edge
export const runtime = 'nodejs';

// GET - Fetch a specific subscription plan by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Check authentication
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Use Prisma model API instead of raw SQL
    const subscriptionPlan = await prisma.subscriptionPlan.findUnique({
      where: { id },
      include: {
        planFeatures: {
          include: { feature: true },
        },
      },
    });

    if (!subscriptionPlan) {
      return NextResponse.json(
        { error: "Subscription plan not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ subscriptionPlan });
  } catch (error: any) {
    console.error("Error fetching subscription plan:", error);
    return NextResponse.json(
      { error: "Failed to fetch subscription plan", details: error.message },
      { status: 500 }
    );
  }
}

// PUT - Update a subscription plan
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Check authentication and authorization
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is admin
    if (session.user.role !== Role.ADMIN) {
      return NextResponse.json(
        { error: "Only administrators can update subscription plans" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const data = await request.json();

    // Sync features to database first
    await prisma.$transaction(
      FEATURE_DEFINITIONS.map((def: FeatureDefinition) =>
        prisma.feature.upsert({
          where: { key: def.key },
          update: {
            name: def.name,
            description: def.description,
            category: def.category,
            isExperimental: def.isExperimental || false,
          },
          create: {
            key: def.key,
            name: def.name,
            description: def.description,
            category: def.category,
            isExperimental: def.isExperimental || false,
          },
        })
      )
    );

    // Check if the subscription plan exists
    const existingPlan = await prisma.subscriptionPlan.findUnique({
      where: { id }
    });

    if (!existingPlan) {
      return NextResponse.json(
        { error: "Subscription plan not found" },
        { status: 404 }
      );
    }

    // Prepare update data
    const updateData: any = {};

    // Only include fields that were provided in the request
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.monthlyPrice !== undefined) updateData.monthlyPrice = parseFloat(data.monthlyPrice);
    if (data.yearlyPrice !== undefined) updateData.yearlyPrice = parseFloat(data.yearlyPrice);
    if (data.lifetimePrice !== undefined) updateData.lifetimePrice = data.lifetimePrice ? parseFloat(data.lifetimePrice) : null;
    if (data.isLifetime !== undefined) updateData.isLifetime = data.isLifetime;
    if (data.isFree !== undefined) updateData.isFree = data.isFree;
    if (data.features !== undefined) {
      const featuresArray = Array.isArray(data.features) ? data.features : [data.features];
      updateData.features = featuresArray;
    }

    const planFeatures: { key: FeatureKey; enabled?: boolean; config?: any }[] =
      Array.isArray(data.planFeatures) ? data.planFeatures : [];

    if (planFeatures.length === 0) {
      return NextResponse.json(
        { error: "At least one feature is required" },
        { status: 400 }
      );
    }

    // Credit-based system fields
    if (data.features === undefined && planFeatures.length > 0) {
      updateData.features = planFeatures.map((feature) => FEATURE_DEFINITION_MAP.get(feature.key)?.name || feature.key);
    }

    if (data.creditsAllowed !== undefined) updateData.creditsAllowed = parseInt(data.creditsAllowed);
    if (data.maxSocialAccounts !== undefined) updateData.maxSocialAccounts = parseInt(data.maxSocialAccounts);
    if (data.autoCaptions !== undefined) updateData.autoCaptions = data.autoCaptions;
    if (data.premiumTemplates !== undefined) updateData.premiumTemplates = data.premiumTemplates;
    if (data.noWatermark !== undefined) updateData.noWatermark = data.noWatermark;

    // Storage and processing fields
    if (data.maxFileSize !== undefined) updateData.maxFileSize = parseInt(data.maxFileSize);
    if (data.storageLimit !== undefined) updateData.storageLimit = parseInt(data.storageLimit);
    if (data.maxConcurrentRequests !== undefined) updateData.maxConcurrentRequests = parseInt(data.maxConcurrentRequests);
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    // Legacy field for backwards compatibility
    if (data.minutesAllowed !== undefined) updateData.minutesAllowed = parseInt(data.minutesAllowed);

    await syncFeaturesToDb(prisma);

    const updatedPlan = await prisma.$transaction(async (tx) => {
      const plan = await tx.subscriptionPlan.update({
        where: { id },
        data: updateData
      });

      if (planFeatures.length > 0) {
        await tx.planFeature.deleteMany({ where: { planId: plan.id } });

        const featureRecords = await tx.feature.findMany({
          where: {
            key: { in: planFeatures.map((f) => f.key) },
          },
        });
        const featureMap = new Map(featureRecords.map((feature) => [feature.key, feature.id]));

        for (const feature of planFeatures) {
          const featureId = featureMap.get(feature.key);
          if (!featureId) continue;

          await tx.planFeature.create({
            data: {
              planId: plan.id,
              featureId,
              enabled: feature.enabled ?? true,
              config: feature.config ?? {},
            },
          });
        }

        // Update storage limit if storage_management feature is enabled
        const storageFeature = planFeatures.find(f => f.key === 'storage_management');
        if (storageFeature?.enabled && storageFeature.config?.storageLimitGB) {
          updateData.storageLimit = storageFeature.config.storageLimitGB;
        }
      }

      return plan;
    });

    const planWithFeatures = await prisma.subscriptionPlan.findUnique({
      where: { id: updatedPlan.id },
      include: { planFeatures: { include: { feature: true } } },
    });

    return NextResponse.json({ subscriptionPlan: planWithFeatures });
  } catch (error: any) {
    console.error("Error updating subscription plan:", error);
    return NextResponse.json(
      { error: "Failed to update subscription plan", details: error.message },
      { status: 500 }
    );
  }
}

// DELETE - Delete a subscription plan
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Check authentication and authorization
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is admin
    if (session.user.role !== Role.ADMIN) {
      return NextResponse.json(
        { error: "Only administrators can delete subscription plans" },
        { status: 403 }
      );
    }

    const { id } = await params;

    // Check if the subscription plan has active subscriptions
    const activeSubscriptionsCount = await prisma.subscription.count({
      where: {
        planId: id,
        status: 'active'
      }
    });

    if (activeSubscriptionsCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete a subscription plan with active subscriptions" },
        { status: 400 }
      );
    }

    // Delete the subscription plan
    await prisma.subscriptionPlan.delete({
      where: { id }
    });

    return NextResponse.json(
      { message: "Subscription plan deleted successfully" },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Error deleting subscription plan:", error);
    return NextResponse.json(
      { error: "Failed to delete subscription plan", details: error.message },
      { status: 500 }
    );
  }
} 