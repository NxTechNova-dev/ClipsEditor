import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { updateSubscriptionRecordsDirect } from '@/lib/stripe-helpers/subscription-direct';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { userId, planId } = await req.json();
    
    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    console.log('=== ADMIN FIX SUBSCRIPTION ===');
    console.log('User ID:', userId);
    console.log('Plan ID:', planId);

    const user = await db.user.findUnique({
      where: { id: userId },
      include: { subscription: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    let plan;
    if (planId) {
      plan = await db.subscriptionPlan.findUnique({
        where: { id: planId }
      });
    } else {
      const plans = await db.subscriptionPlan.findMany({
        where: { isActive: true },
        orderBy: { monthlyPrice: 'asc' },
        take: 1
      });
      plan = plans[0];
    }

    if (!plan) {
      return NextResponse.json({ error: 'No active plan found' }, { status: 404 });
    }

    console.log('Using plan:', plan.name, 'Credits:', plan.creditsAllowed);

    const testSubscriptionId = `manual_sub_${Date.now()}`;
    const testCustomerId = user.stripeCustomerId || `manual_cus_${Date.now()}`;
    const testPriceId = user.stripePriceId || `manual_price_${Date.now()}`;
    const periodEnd = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;

    const result = await updateSubscriptionRecordsDirect(
      userId,
      testSubscriptionId,
      testCustomerId,
      testPriceId,
      periodEnd,
      plan.id,
      'active',
      plan.creditsAllowed,
      plan.name.toLowerCase().replace(/\s+/g, '_')
    );

    const verify = await db.user.findUnique({
      where: { id: userId },
      include: { subscription: true }
    });

    return NextResponse.json({
      success: true,
      message: 'Subscription fixed',
      data: {
        user: {
          id: verify?.id,
          email: verify?.email,
          isSubscribed: verify?.isSubscribed
        },
        subscription: {
          id: verify?.subscription?.id,
          status: verify?.subscription?.status,
          plan: verify?.subscription?.plan,
          creditsAllowed: verify?.subscription?.creditsAllowed,
          creditsUsed: verify?.subscription?.creditsUsed
        }
      }
    });
  } catch (error: any) {
    console.error('Fix subscription error:', error);
    return NextResponse.json(
      { error: 'Failed to fix subscription', details: error.message },
      { status: 500 }
    );
  }
}
