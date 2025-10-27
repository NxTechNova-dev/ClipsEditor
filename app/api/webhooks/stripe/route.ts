import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import Stripe from 'stripe';
import { db } from '@/lib/db';
import { stripe as stripeClient, webhookSecret, initializeStripe, ensureStripe } from '@/lib/stripe';
import { updateSubscriptionRecordsDirect } from '@/lib/stripe-helpers/subscription-direct';
import { Role } from '@/lib/constants';

// Force dynamic rendering and disable static optimization
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

let stripe: Stripe;

export async function POST(req: Request) {
  const requestId = `webhook_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  try {
    // CRITICAL: Read body FIRST before any other async operations
    // Next.js can only read the body stream once
    const body = await req.text();
    const headersList = await headers();
    const signature = headersList.get('stripe-signature');
    
    console.log(`\n\n========================================`);
    console.log(`==== STRIPE WEBHOOK RECEIVED [${requestId}] ====`);
    console.log(`========================================`);
    console.log(`[${requestId}] Timestamp: ${new Date().toISOString()}`);
    console.log(`[${requestId}] Request URL: ${req.url}`);
    console.log(`[${requestId}] Body length:`, body.length);
    console.log(`[${requestId}] Has signature:`, !!signature);
    console.log(`[${requestId}] Signature preview:`, signature?.substring(0, 50) + '...');
    
    if (!signature) {
      console.error(`[${requestId}] No Stripe signature`);
      return new NextResponse('No signature', { status: 400 });
    }
    
    console.log(`[${requestId}] Initializing Stripe...`);
    await initializeStripe();
    
    try {
      stripe = ensureStripe();
    } catch (stripeError) {
      console.error(`[${requestId}] Stripe not configured:`, stripeError);
      return new NextResponse('Stripe configuration error', { status: 500 });
    }

    console.log(`[${requestId}] Webhook secret available:`, !!webhookSecret);
    console.log(`[${requestId}] Webhook secret preview:`, webhookSecret?.substring(0, 15) + '...');
    console.log(`[${requestId}] Webhook secret FULL (for debug):`, webhookSecret);
    console.log(`[${requestId}] Signature FULL:`, signature);
    
    // Debug: Log first 200 chars of body to verify it's JSON
    console.log(`[${requestId}] Body preview (first 200 chars):`, body.substring(0, 200));
    console.log(`[${requestId}] Body type:`, typeof body);
    console.log(`[${requestId}] Body encoding check - starts with {:`, body.trim().startsWith('{'));
    
    if (!webhookSecret) {
      console.error(`[${requestId}] CRITICAL: No webhook secret!`);
      console.error(`[${requestId}] Env STRIPE_WEBHOOK_SECRET:`, !!process.env.STRIPE_WEBHOOK_SECRET);
      return new NextResponse('Webhook secret not configured', { status: 500 });
    }

    let event: Stripe.Event;

    try {
      // Try signature verification with tolerance
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret, 300); // 5 min tolerance
      console.log(`[${requestId}] ✓ Signature verified`);
      console.log(`[${requestId}] Event type:`, event.type);
    } catch (error: any) {
      console.error(`[${requestId}] Signature verification failed:`, error.message);
      console.error(`[${requestId}] Error type:`, error.type);
      console.error(`[${requestId}] Full error:`, JSON.stringify(error, null, 2));
      
      // Try to manually verify for debugging
      try {
        const sigElements = signature.split(',');
        console.error(`[${requestId}] Signature elements:`, sigElements);
        const timestamp = sigElements.find(el => el.startsWith('t='))?.split('=')[1];
        const v1Signature = sigElements.find(el => el.startsWith('v1='))?.split('=')[1];
        console.error(`[${requestId}] Extracted timestamp:`, timestamp);
        console.error(`[${requestId}] Extracted v1:`, v1Signature);
        console.error(`[${requestId}] Current time:`, Math.floor(Date.now() / 1000));
        console.error(`[${requestId}] Time diff (seconds):`, Math.floor(Date.now() / 1000) - parseInt(timestamp || '0'));
      } catch (debugError) {
        console.error(`[${requestId}] Debug parsing failed:`, debugError);
      }
      
      return new NextResponse(`Webhook Error: ${error.message}`, { status: 400 });
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      
      console.log(`[${requestId}] Session ID:`, session.id);
      console.log(`[${requestId}] Session metadata:`, session.metadata);
      
      if (!session.metadata?.userId) {
        console.error(`[${requestId}] No userId in metadata`);
        return new NextResponse(null, { status: 200 });
      }

      if (session.subscription) {
        const subscriptionId = typeof session.subscription === 'string' 
          ? session.subscription 
          : (session.subscription as any).id;
        
        console.log(`[${requestId}] Retrieving subscription:`, subscriptionId);
        
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        const periodEnd = (subscription as any).current_period_end;
        const customer_id = typeof subscription.customer === 'string' 
          ? subscription.customer 
          : subscription.customer.id;
        const price_id = subscription.items.data[0]?.price.id;
        
        let creditsAllowed = 0;
        const planId = session.metadata.planId || 'default';
        
        if (session.metadata.creditsAllowed) {
          creditsAllowed = parseInt(session.metadata.creditsAllowed);
        } else if (session.metadata.planId) {
          const plan = await db.subscriptionPlan.findUnique({
            where: { id: session.metadata.planId }
          });
          if (plan) {
            creditsAllowed = plan.creditsAllowed;
          }
        }
        
        console.log(`[${requestId}] Creating subscription for user:`, session.metadata.userId);
        console.log(`[${requestId}] Credits:`, creditsAllowed);
        
        const result = await updateSubscriptionRecordsDirect(
          session.metadata.userId,
          subscription.id,
          customer_id,
          price_id,
          periodEnd,
          planId,
          subscription.status,
          creditsAllowed,
          session.metadata.planName
        );
        
        console.log(`[${requestId}] ✓ Subscription created`);
        console.log(`[${requestId}] User isSubscribed:`, result.user.isSubscribed);
        console.log(`[${requestId}] Credits allowed:`, result.subscription.creditsAllowed);
      }
    }

    return new NextResponse(null, { status: 200 });
  } catch (error: any) {
    console.error(`[${requestId}] Webhook error:`, error);
    return new NextResponse(`Webhook failed: ${error.message}`, { status: 500 });
  }
}
