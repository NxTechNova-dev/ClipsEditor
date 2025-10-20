import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { getUserCreditBalance } from '@/lib/credits'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    // Get the user's session
    const session = await auth()
    
    if (!session || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    console.log("GET credits API called for user:", session.user.email);

    // Use the centralized credit balance function
    const creditBalance = await getUserCreditBalance(session.user.id);
    
    // Get all credit transactions to calculate used credits
    const allTransactions = await prisma.creditTransaction.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' }
    });
    
    // Calculate total credits added (positive transactions)
    const totalAdded = allTransactions
      .filter(t => ['TRIAL', 'PLAN', 'PURCHASE', 'BONUS', 'REFUND'].includes(t.type))
      .reduce((sum, t) => sum + t.amount, 0);
    
    // Calculate total credits used (negative transactions)
    const totalUsed = Math.abs(
      allTransactions
        .filter(t => ['INPUT', 'OUTPUT'].includes(t.type))
        .reduce((sum, t) => sum + t.amount, 0)
    );

    const creditsData = {
      totalCredits: totalAdded,
      trialCredits: creditBalance.trialCredits,
      planCredits: creditBalance.planCredits,
      additionalCredits: creditBalance.additionalCredits,
      usedCredits: totalUsed,
      remainingCredits: creditBalance.totalCredits,
      hasSubscription: creditBalance.hasActiveSubscription,
      lastUpdated: new Date().toISOString()
    };

    return NextResponse.json(creditsData);
  } catch (error) {
    console.error('Error fetching user credits:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}