import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";
import { FeatureKey, FEATURE_DEFINITION_MAP, FEATURE_DEFINITIONS } from "@/data/featureRegistry";
import type { FeatureDefinition } from "@/data/featureRegistry";
import { syncFeaturesToDb } from "@/lib/features/sync";

// Force this route to be treated as a server-side route, not Edge
export const runtime = 'nodejs';

// POST - Create a new subscription plan with special handling for form data
export async function POST(req: NextRequest) {
  try {
    // Check authentication and authorization
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is admin
    if (session.user.role !== Role.ADMIN) {
      return NextResponse.json(
        { error: "Only administrators can create subscription plans" },
        { status: 403 }
      );
    }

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

    // Get data from request
    const data = await req.json();
    
    // Parse feature lines
    let features = [];
    if (typeof data.features === 'string') {
      // Split by newlines, trim spaces, and filter empty lines
      features = data.features
        .split('\n')
        .map((line: string) => line.trim())
        .filter((line: string) => line.length > 0);
    } else if (Array.isArray(data.features)) {
      features = data.features;
    }

    const planFeatures: { key: FeatureKey; enabled?: boolean; config?: any }[] = Array.isArray(data.planFeatures)
      ? data.planFeatures
      : [];

    // Handle pricing logic based on plan type
    const isFree = data.isFree || false;
    const isLifetime = data.isLifetime || false;
    const monthlyPrice = isFree || isLifetime ? 0 : parseFloat(data.monthlyPrice || 0);
    const yearlyPrice = isFree || isLifetime ? 0 : parseFloat(data.yearlyPrice || 0);
    const lifetimePrice = isLifetime ? parseFloat(data.lifetimePrice || 0) : null;
    
    // Validate and prepare data for credit-based system
    const name = data.name?.trim() || '';
    const description = data.description?.trim() || '';
    
    // New credit-based fields
    const creditsAllowed = parseInt(data.creditsAllowed || 1000);
    const maxSocialAccounts = parseInt(data.maxSocialAccounts || 1);
    const autoCaptions = data.autoCaptions || false;
    const premiumTemplates = data.premiumTemplates || false;
    const noWatermark = data.noWatermark || false;
    
    // Storage and processing
    const maxFileSize = parseInt(data.maxFileSize || 100);
    const maxConcurrentRequests = parseInt(data.maxConcurrentRequests || 2);
    const storageLimit = parseInt(data.storageLimit || 1);
    const isActive = data.isActive === undefined ? true : !!data.isActive;
    
    // Legacy field for backwards compatibility
    const minutesAllowed = parseInt(data.minutesAllowed || 60);
    
    // Validate data
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    
    if (!description) {
      return NextResponse.json({ error: "Description is required" }, { status: 400 });
    }
    
    if (planFeatures.length === 0) {
      return NextResponse.json({ error: "At least one feature is required" }, { status: 400 });
    }

    if (features.length === 0) {
      const registryNames = planFeatures.map((feature) => FEATURE_DEFINITION_MAP.get(feature.key)?.name || feature.key);
      features = registryNames;
    }
    
    // Insert the new plan using Prisma model API instead of raw SQL
    try {
      await syncFeaturesToDb(prisma);

      // Create a new subscription plan with credit-based system
      const newPlan = await prisma.$transaction(async (tx) => {
        const createdPlan = await tx.subscriptionPlan.create({
          data: {
            name,
            description,
            monthlyPrice,
            yearlyPrice,
            lifetimePrice,
            isLifetime,
            isFree,
            features,

            // New credit-based system
            creditsAllowed,

            // Feature gating
            maxSocialAccounts,
            autoCaptions,
            premiumTemplates,
            noWatermark,

            // Storage and processing
            maxFileSize,
            storageLimit,
            maxConcurrentRequests,
            isActive,

            // Legacy field for backwards compatibility
            minutesAllowed,
          }
        });

        if (planFeatures.length > 0) {
          const availableFeatures = await tx.feature.findMany({
            where: { key: { in: planFeatures.map((f) => f.key) } },
          });

          const featureMap = new Map(availableFeatures.map((feature) => [feature.key, feature.id]));

          for (const feature of planFeatures) {
            const featureId = featureMap.get(feature.key);
            if (!featureId) continue;

            await tx.planFeature.create({
              data: {
                planId: createdPlan.id,
                featureId,
                enabled: feature.enabled ?? true,
                config: feature.config ?? {},
              }
            });
          }

          // Update storage limit if storage_management feature is enabled
          const storageFeature = planFeatures.find(f => f.key === 'storage_management');
          if (storageFeature?.enabled && storageFeature.config?.storageLimitGB) {
            await tx.subscriptionPlan.update({
              where: { id: createdPlan.id },
              data: {
                storageLimit: storageFeature.config.storageLimitGB
              }
            });
          }
        }

        return createdPlan;
      });

      const planWithFeatures = await prisma.subscriptionPlan.findUnique({
        where: { id: newPlan.id },
        include: { planFeatures: { include: { feature: true } } },
      });

      // Return success with created plan
      return NextResponse.json({
        success: true,
        message: "Subscription plan created successfully",
        subscriptionPlan: planWithFeatures
      }, { status: 201 });
    } catch (dbError: any) {
      console.error("Database error creating plan:", dbError);
      return NextResponse.json({
        error: "Database error creating plan",
        details: dbError.message
      }, { status: 500 });
    }
  } catch (error: any) {
    console.error("Error creating subscription plan:", error);
    return NextResponse.json(
      { 
        error: "Failed to create subscription plan", 
        details: error.message || "Unknown error occurred"
      },
      { status: 500 }
    );
  }
} 