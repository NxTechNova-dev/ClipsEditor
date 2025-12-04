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
      // Only get active subscription plans and select specific fields using Prisma model API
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
      
      return NextResponse.json({ 
        subscriptionPlans,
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