import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getUserCreditBalance, getCreditUsageStats } from "@/lib/credits";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get current balance (remaining)
    const creditBalance = await getUserCreditBalance(session.user.id);

    // Get usage stats to calculate total allocated
    const usageStats = await getCreditUsageStats(session.user.id);
    const usedCredits = usageStats?.totalUsed || 0;

    // Calculate effective total based on standard display logic
    // Total shown = Remaining + Used
    const totalCredits = creditBalance.totalCredits + usedCredits;

    // Get user subscription for additional limits
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        subscription: true
      }
    });

    // Get storage and concurrent limits from subscription or defaults
    const storageLimit = user?.subscription?.minutesAllowed || 60;
    const maxConcurrentRequests = user?.subscription?.minutesAllowed ? Math.ceil(user.subscription.minutesAllowed / 10) : 6;

    const plan = user?.subscription?.plan || 'Free';

    // Structure matching what components/user-credits.tsx expects
    return NextResponse.json({
      totalCredits,
      usedCredits,
      remainingCredits: creditBalance.totalCredits,
      plan,
      storageLimit,
      maxConcurrentRequests,
    });

  } catch (error: any) {
    console.error("Error fetching user credits:", error);
    return NextResponse.json({ error: "Failed to fetch credits" }, { status: 500 });
  }
}