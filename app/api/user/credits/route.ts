import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { getUserCreditBalance } from '@/lib/credits'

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
    
    // Calculate used credits (total available - remaining)
    const usedCredits = Math.max(0, creditBalance.totalCredits);

    const creditsData = {
      totalCredits: creditBalance.totalCredits,
      trialCredits: creditBalance.trialCredits,
      planCredits: creditBalance.planCredits,
      additionalCredits: creditBalance.additionalCredits,
      usedCredits: 0, // This is now tracked via negative transactions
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