import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Force this route to be treated as a server-side route, not Edge
export const runtime = 'nodejs';

// GET - Fetch all subscription plans for public access
export async function GET(request: NextRequest) {
  try {
    console.log('Fetching subscription plans for public access');

    const { searchParams } = new URL(request.url);
    const lifetimeOnly = searchParams.get('lifetime') === 'true';

    // Proceed with fetching plans
    try {
      // 1. Get active active plans
      const subscriptionPlans = await prisma.subscriptionPlan.findMany({
        where: {
          isActive: true,
          ...(lifetimeOnly ? { isLifetime: true } : { isLifetime: false }),
        },
        select: {
          id: true,
          name: true,
          description: true,
          monthlyPrice: true,
          yearlyPrice: true,
          lifetimePrice: true,
          isLifetime: true,
          isFree: true,
          features: true,
          minutesAllowed: true,
          creditsAllowed: true,
          maxSocialAccounts: true,
          maxFileSize: true,
          maxConcurrentRequests: true,
          storageLimit: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          planFeatures: {
            include: { feature: true },
          },
        },
        orderBy: {
          monthlyPrice: 'asc'
        }
      });

      // 2. Fetch Active, Public Discounts
      const now = new Date();
      const rawDiscounts = await prisma.discount.findMany({
        where: {
          isActive: true,
          isPublic: true,
          AND: [
            {
              OR: [
                { validFrom: null },
                { validFrom: { lte: now } }
              ]
            },
            {
              OR: [
                { validUntil: null },
                { validUntil: { gte: now } }
              ]
            }
          ]
        }
      });

      // Filter by maxUses in memory
      const discounts = rawDiscounts.filter((d: any) => {
        if (d.maxUses && d.usedCount >= d.maxUses) return false;
        return true;
      });

      // 3. Map discounts to plans
      const plansWithDiscounts = subscriptionPlans.map((plan: any) => {
        // Find best applicable discount
        const applicableDiscounts = discounts.filter((d: any) =>
          !d.planId || d.planId === plan.id
        );

        // Pick highest value if multiple (simple logic)
        // Convert to absolute value for safe comparison? percentage is tricky.
        // Let's just pick the first one for now or sort by value.
        // Priority: Plan specific > Global.

        // Sort: Plan specific first, then highest value.
        applicableDiscounts.sort((a: any, b: any) => {
          if (a.planId && !b.planId) return -1;
          if (!a.planId && b.planId) return 1;
          return b.value - a.value;
        });

        const activeDiscount = applicableDiscounts[0] ? {
          code: applicableDiscounts[0].code,
          type: applicableDiscounts[0].type,
          value: applicableDiscounts[0].value
        } : null;

        return {
          ...plan,
          activeDiscount
        };
      });

      return NextResponse.json({
        subscriptionPlans: plansWithDiscounts,
        timestamp: new Date().toISOString()
      });
    } catch (queryError: any) {
      console.error('Error in subscription plans query:', queryError);
      throw queryError; // Re-throw to be caught by outer handler
    }
  } catch (error: any) {
    console.error("Error fetching subscription plans:", error);

    // Create a detailed error response but limit sensitive info in production
    const errorResponse = {
      error: "Failed to fetch subscription plans",
      message: "An error occurred while retrieving subscription plans.",
      code: error.code || "UNKNOWN_ERROR"
    };

    // Add stack trace in development only
    if (process.env.NODE_ENV === 'development') {
      (errorResponse as any).details = error.message;
      (errorResponse as any).stack = error.stack;
    }

    return NextResponse.json(errorResponse, { status: 500 });
  }
} 