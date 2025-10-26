import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { stripe as stripeClient, initializeStripe, ensureStripe } from '@/lib/stripe';
import { db } from '@/lib/db';
import { updateSubscriptionRecordsDirect } from '@/lib/stripe-helpers/subscription-direct';
import Stripe from 'stripe';

export const runtime = 'nodejs';

/**
 * Manual subscription sync endpoint for users who paid but webhook failed
 * Call this when user has paid in Stripe but shows "No active subscription"
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    console.log(`[Sync] Manual subscription sync requested for user: ${session.user.id}`);

    // Initialize Stripe
    await initializeStripe();
    const stripe = ensureStripe();

    // Get user from database
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        isSubscribed: true,
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    console.log(`[Sync] User found - email: ${user.email}, stripeCustomerId: ${user.stripeCustomerId}`);

    let subscriptions: Stripe.Subscription[] = [];

    // Try to find subscriptions by customer ID
    if (user.stripeCustomerId) {
      console.log(`[Sync] Searching by customer ID: ${user.stripeCustomerId}`);
      try {
        const result = await stripe.subscriptions.list({
          customer: user.stripeCustomerId,
          status: 'all',
          limit: 10,
        });
        subscriptions = result.data;
        console.log(`[Sync] Found ${subscriptions.length} subscriptions for customer`);
      } catch (error) {
        console.error(`[Sync] Error fetching by customer ID:`, error);
      }
    }

    // If no customer ID or no subscriptions found, search by email
    if (subscriptions.length === 0 && user.email) {
      console.log(`[Sync] Searching by email: ${user.email}`);
      try {
        const customers = await stripe.customers.list({
          email: user.email,
          limit: 5,
        });

        console.log(`[Sync] Found ${customers.data.length} customers with email ${user.email}`);

        for (const customer of customers.data) {
          const result = await stripe.subscriptions.list({
            customer: customer.id,
            status: 'all',
            limit: 10,
          });
          subscriptions.push(...result.data);
        }

        console.log(`[Sync] Total subscriptions found by email: ${subscriptions.length}`);
      } catch (error) {
        console.error(`[Sync] Error searching by email:`, error);
      }
    }

    if (subscriptions.length === 0) {
      console.log(`[Sync] No subscriptions found in Stripe for user`);
      return NextResponse.json({
        success: false,
        message: 'No subscriptions found in Stripe for your account',
        foundInStripe: false,
      });
    }

    // Find the most recent active or trialing subscription
    const activeSubscription = subscriptions.find(s => s.status === 'active' || s.status === 'trialing')
      || subscriptions.sort((a, b) => b.created - a.created)[0];

    console.log(`[Sync] Processing subscription: ${activeSubscription.id}, status: ${activeSubscription.status}`);

    const customerId = typeof activeSubscription.customer === 'string' 
      ? activeSubscription.customer 
      : activeSubscription.customer.id;
    const priceId = activeSubscription.items.data[0]?.price.id;
    const periodEnd = (activeSubscription as any).current_period_end || Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;

    if (!priceId) {
      return NextResponse.json({
        success: false,
        message: 'Subscription found but missing price information',
        foundInStripe: true,
      });
    }

    // Get plan ID from metadata or use default
    let planId = 'default';
    let minutesAllowed = 100;

    // Try to find matching plan by price
    try {
      const plans = await db.subscriptionPlan.findMany();
      for (const plan of plans) {
        // This is a simple match - you might need more sophisticated logic
        if (plan.name.toLowerCase().includes('basic')) {
          planId = plan.id;
          minutesAllowed = plan.minutesAllowed;
          break;
        }
      }
    } catch (error) {
      console.error(`[Sync] Error finding plan:`, error);
    }

    console.log(`[Sync] Updating database with subscription data`);

    // Update the database
    const result = await updateSubscriptionRecordsDirect(
      session.user.id,
      activeSubscription.id,
      customerId,
      priceId,
      periodEnd,
      planId,
      activeSubscription.status,
      minutesAllowed
    );

    console.log(`[Sync] Database updated successfully`);
    console.log(`[Sync] User isSubscribed: ${result.user.isSubscribed}`);
    console.log(`[Sync] Subscription status: ${result.subscription.status}`);

    return NextResponse.json({
      success: true,
      message: 'Subscription synced successfully',
      foundInStripe: true,
      subscription: {
        id: result.subscription.id,
        status: result.subscription.status,
        plan: result.subscription.plan,
        minutesAllowed: result.subscription.minutesAllowed,
      }
    });

  } catch (error: any) {
    console.error('[Sync] Error syncing subscription:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to sync subscription',
      details: error.message,
    }, { status: 500 });
  }
}
