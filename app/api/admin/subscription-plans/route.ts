import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";
import { FeatureKey } from "@/data/featureRegistry";
import { syncFeaturesToDb } from "@/lib/features/sync";

// Force this route to be treated as a server-side route, not Edge
export const runtime = 'nodejs';

// GET - Fetch all subscription plans
export async function GET() {
  try {
    // Check authentication
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Use Prisma model API instead of raw SQL
    const subscriptionPlans = await prisma.subscriptionPlan.findMany({
      orderBy: {
        monthlyPrice: 'asc'
      },
      include: {
        planFeatures: {
          include: { feature: true },
        },
      },
    });

    return NextResponse.json({ subscriptionPlans });
  } catch (error: any) {
    console.error("Error fetching subscription plans:", error);
    return NextResponse.json(
      { error: "Failed to fetch subscription plans", details: error.message },
      { status: 500 }
    );
  }
}

// POST - Create a new subscription plan
export async function POST(req: Request) {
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

    // Get data from request
    const data = await req.json();
    
    // Validate required fields for credit-based system
    const requiredFields = [
      "name", 
      "description", 
      "monthlyPrice", 
      "yearlyPrice", 
      "features", 
      "creditsAllowed", 
      "maxFileSize", 
      "maxConcurrentRequests", 
      "storageLimit",
      "maxSocialAccounts"
    ];
    
    for (const field of requiredFields) {
      if (data[field] === undefined) {
        return NextResponse.json(
          { error: `Missing required field: ${field}` },
          { status: 400 }
        );
      }
    }

    const normalizedFeatures: { key: FeatureKey; enabled?: boolean; config?: any }[] =
      Array.isArray(data.planFeatures)
        ? data.planFeatures
        : [];

    const featuresRaw = data.features || [];
    const features = Array.isArray(featuresRaw) ? featuresRaw : [featuresRaw];

    await syncFeaturesToDb(prisma);

    const subscriptionPlan = await prisma.$transaction(async (tx) => {
      const plan = await tx.subscriptionPlan.create({
        data: {
          name: data.name,
          description: data.description,
          monthlyPrice: parseFloat(data.monthlyPrice),
          yearlyPrice: parseFloat(data.yearlyPrice),
          features: features,

          // New credit-based system
          creditsAllowed: parseInt(data.creditsAllowed) || 0,

          // Feature gating
          maxSocialAccounts: parseInt(data.maxSocialAccounts) || 1,
          autoCaptions: data.autoCaptions || false,
          premiumTemplates: data.premiumTemplates || false,
          noWatermark: data.noWatermark || false,

          // Updated storage and processing
          maxFileSize: parseInt(data.maxFileSize),
          storageLimit: parseInt(data.storageLimit) || 1,
          maxConcurrentRequests: parseInt(data.maxConcurrentRequests),
          isActive: data.isActive !== undefined ? data.isActive : true,

          // Legacy field for backwards compatibility
          minutesAllowed: parseInt(data.minutesAllowed) || 60,
        }
      });

      if (normalizedFeatures.length > 0) {
        const featuresFromDb = await tx.feature.findMany({
          where: {
            key: { in: normalizedFeatures.map((f) => f.key) },
          },
        });
        const featureMap = new Map(featuresFromDb.map((f) => [f.key, f.id]));

        for (const feature of normalizedFeatures) {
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
      }

      return plan;
    });

    const planWithFeatures = await prisma.subscriptionPlan.findUnique({
      where: { id: subscriptionPlan.id },
      include: { planFeatures: { include: { feature: true } } },
    });

    return NextResponse.json({ subscriptionPlan: planWithFeatures }, { status: 201 });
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