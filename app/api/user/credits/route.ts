import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getUserCreditBalance } from "@/lib/credits";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get credit balance
    const creditBalance = await getUserCreditBalance(session.user.id);
    
    // Get user subscription for additional limits
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        subscription: true
      }
    });
    
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Get storage and concurrent limits from subscription or defaults
    const storageLimit = user.subscription?.minutesAllowed || 60; // Default to 60 minutes worth of storage
    const maxConcurrentRequests = user.subscription?.minutesAllowed ? Math.ceil(user.subscription.minutesAllowed / 10) : 6; // Default concurrent requests

    return NextResponse.json({
      credits: creditBalance.totalCredits,
      remainingCredits: creditBalance.totalCredits,
      storageLimit,
      maxConcurrentRequests,
    });

  } catch (error: any) {
    console.error("Error fetching user credits:", error);
    return NextResponse.json({ error: "Failed to fetch credits" }, { status: 500 });
  }
}