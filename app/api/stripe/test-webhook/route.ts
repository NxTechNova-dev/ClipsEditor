// app/api/stripe/test-webhook/route.ts
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { updateSubscriptionRecordsDirect } from '@/lib/stripe-helpers/subscription-direct';

// Force this route to be treated as a server-side route, not Edge
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Test endpoint to manually trigger subscription creation
 * This helps debug webhook issues by simulating the webhook flow
 */
export async function POST(req: Request) {
  try {
    // Only allow authenticated admins to access this endpoint
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { userId, planId } = await req.json();

    if (!userId || !planId) {
      return NextResponse.json({ error: 'userId and planId are required' }, { status: 400 });
    }

    console.log('==== TEST WEBHOOK ENDPOINT ====');
    console.log('Testing subscription creation for user:', userId);
    console.log('Plan ID:', planId);

    // Get user details
    const user = await db.user.findUnique({
      where: { id: userId },
      include: { subscription: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get plan details
    const plan = await db.subscriptionPlan.findUnique({
      where: { id: planId }
    });

    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    console.log('User email:', user.email);
    console.log('Plan name:', plan.name);
    console.log('Plan credits:', plan.creditsAllowed);

    // Create test subscription data
    const testSubscriptionId = `test_sub_${Date.now()}`;
    const testCustomerId = user.stripeCustomerId || `test_cus_${Date.now()}`;
    const testPriceId = `test_price_${Date.now()}`;
    const periodEnd = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60; // 30 days from now

    console.log('Creating subscription with test data...');
    console.log('Subscription ID:', testSubscriptionId);
    console.log('Customer ID:', testCustomerId);
    console.log('Price ID:', testPriceId);
    console.log('Period End:', new Date(periodEnd * 1000).toISOString());

    // Call the same function the webhook uses
    const result = await updateSubscriptionRecordsDirect(
      userId,
      testSubscriptionId,
      testCustomerId,
      testPriceId,
      periodEnd,
      planId,
      'active',
      plan.creditsAllowed,
      plan.name.toLowerCase().replace(/\s+/g, '_')
    );

    console.log('==== TEST WEBHOOK SUCCESS ====');
    console.log('User isSubscribed:', result.user.isSubscribed);
    console.log('Subscription created:', result.isNew);
    console.log('Subscription ID:', result.subscription.id);
    console.log('Credits allowed:', result.subscription.creditsAllowed);
    console.log('Credits used:', result.subscription.creditsUsed);

    // Verify the data by querying it back
    const verifyUser = await db.user.findUnique({
      where: { id: userId },
      select: {
        isSubscribed: true,
        stripeSubscriptionId: true,
        stripeCustomerId: true
      }
    });

    const verifySub = await db.subscription.findFirst({
      where: { userId },
      select: {
        id: true,
        status: true,
        planId: true,
        creditsAllowed: true,
        creditsUsed: true,
        plan: true
      }
    });

    console.log('==== VERIFICATION ====');
    console.log('User isSubscribed:', verifyUser?.isSubscribed);
    console.log('Subscription exists:', !!verifySub);
    console.log('Subscription status:', verifySub?.status);
    console.log('Subscription credits:', verifySub?.creditsAllowed);

    return NextResponse.json({
      success: true,
      message: 'Test subscription created successfully',
      data: {
        user: {
          id: result.user.id,
          email: user.email,
          isSubscribed: result.user.isSubscribed
        },
        subscription: {
          id: result.subscription.id,
          plan: result.subscription.plan,
          status: result.subscription.status,
          creditsAllowed: result.subscription.creditsAllowed,
          creditsUsed: result.subscription.creditsUsed,
          isNew: result.isNew
        },
        verification: {
          userIsSubscribed: verifyUser?.isSubscribed,
          subscriptionExists: !!verifySub,
          subscriptionStatus: verifySub?.status
        }
      }
    });
  } catch (error: any) {
    console.error('Test webhook error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Test webhook failed',
        details: error.message,
        stack: error.stack
      },
      { status: 500 }
    );
  }
}
