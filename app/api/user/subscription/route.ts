import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Get the authenticated user
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Authentication required' }, 
        { status: 401 }
      );
    }
    
    console.log(`[Subscription API] Fetching subscription for user: ${session.user.id}`);
    
    // Get user with subscription data
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { 
        subscription: {
          include: {
            subscriptionPlan: true
          }
        }
      }
    });

    if (!user) {
      console.error(`[Subscription API] User not found: ${session.user.id}`);
      return NextResponse.json(
        { error: 'User not found' }, 
        { status: 404 }
      );
    }

    console.log(`[Subscription API] User found - isSubscribed: ${user.isSubscribed}, has subscription record: ${!!user.subscription}`);

    // If user has no subscription record, return data based on isSubscribed flag
    if (!user.subscription) {
      console.log(`[Subscription API] No subscription record found for user ${session.user.id}`);
      
      // Return based on isSubscribed flag - this might be set by webhook before subscription record is created
      return NextResponse.json({
        hasSubscription: !!user.isSubscribed,
        isSubscribed: !!user.isSubscribed,
        subscription: user.isSubscribed ? {
          status: 'active',
          plan: 'Unknown',
          stripeSubscriptionId: user.stripeSubscriptionId,
          stripeCustomerId: user.stripeCustomerId,
          stripePriceId: user.stripePriceId,
          stripeCurrentPeriodEnd: user.stripeCurrentPeriodEnd?.toISOString(),
          endDate: user.stripeCurrentPeriodEnd?.toISOString(),
          minutesAllowed: 0,
          minutesUsed: 0,
        } : null
      });
    }

    console.log(`[Subscription API] Subscription found - status: ${user.subscription.status}, plan: ${user.subscription.plan}`);

    // Format dates for easier consumption by the frontend
    const formattedSubscription = {
      ...user.subscription,
      startDate: user.subscription.startDate?.toISOString(),
      endDate: user.subscription.endDate?.toISOString(),
      stripeCurrentPeriodEnd: user.subscription.stripeCurrentPeriodEnd?.toISOString(),
    };

    // Return user's subscription data
    return NextResponse.json({
      hasSubscription: true,
      isSubscribed: !!user.isSubscribed,
      subscription: formattedSubscription
    });
  } catch (error: any) {
    console.error('[Subscription API] Error fetching user subscription:', error);
    return NextResponse.json(
      { error: 'Failed to fetch subscription information', details: error.message },
      { status: 500 }
    );
  }
} 