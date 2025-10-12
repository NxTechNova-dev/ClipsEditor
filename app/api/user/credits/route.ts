import { NextResponse } from 'next/server'
import { auth } from '@/auth'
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

    // Get user with subscription details
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        subscription: {
          include: {
            subscriptionPlan: true
          }
        },
        creditTransactions: {
          where: {
            type: {
              in: ['PURCHASE', 'BONUS', 'REFUND'] // Only positive credit transactions
            }
          },
          orderBy: {
            createdAt: 'desc'
          }
        }
      }
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Calculate credits based on subscription and usage
    let totalCredits = 0;
    let usedCredits = 0;

    if (user.subscription && user.subscription.subscriptionPlan) {
      // User has an active subscription
      totalCredits = user.subscription.creditsAllowed || user.subscription.subscriptionPlan.creditsAllowed || 0;
      usedCredits = user.subscription.creditsUsed || 0;
    } else {
      // For users without subscription, check if they have trial credits or purchased credits
      const creditTransactions = user.creditTransactions;
      const totalPurchased = creditTransactions.reduce((sum, transaction) => {
        return sum + (transaction.amount || 0);
      }, 0);

      // Calculate used credits from videos and clips
      const videos = await prisma.video.findMany({
        where: { userId: user.id },
        include: {
          clips: {
            select: {
              creditsDeducted: true
            }
          }
        }
      });

      const videoCreditsUsed = videos.reduce((sum, video) => {
        const videoCredits = video.creditsDeducted || 0;
        const clipCredits = video.clips.reduce((clipSum, clip) => {
          return clipSum + (clip.creditsDeducted || 0);
        }, 0);
        return sum + videoCredits + clipCredits;
      }, 0);

      // Default trial credits if no subscription
      const trialCredits = 100; // Default trial credits
      totalCredits = trialCredits + totalPurchased;
      usedCredits = Math.min(videoCreditsUsed, totalCredits);
    }

    const remainingCredits = Math.max(totalCredits - usedCredits, 0);

    const creditsData = {
      totalCredits,
      usedCredits,
      remainingCredits,
      hasSubscription: !!user.subscription,
      subscriptionPlan: user.subscription?.subscriptionPlan?.name || null,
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