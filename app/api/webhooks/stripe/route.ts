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
    // Read body and headers FIRST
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
    console.log(`[${requestId}] Webhook secret:`, webhookSecret);
    console.log(`[${requestId}] Expected secret: whsec_bt3TvzidSLLkZKoE1Oc5SHB3l6HRwbCE`);
    console.log(`[${requestId}] Secrets match:`, webhookSecret === 'whsec_bt3TvzidSLLkZKoE1Oc5SHB3l6HRwbCE');
    
    if (!webhookSecret) {
      console.error(`[${requestId}] CRITICAL: No webhook secret!`);
      console.error(`[${requestId}] Env STRIPE_WEBHOOK_SECRET:`, !!process.env.STRIPE_WEBHOOK_SECRET);
      return new NextResponse('Webhook secret not configured', { status: 500 });
    }

    let event: Stripe.Event;

    try {
      // Stripe expects string body for App Router
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret, 300);
      console.log(`[${requestId}] ✓ Signature verified`);
      console.log(`[${requestId}] Event type:`, event.type);
    } catch (error: any) {
      console.error(`[${requestId}] ✗ Signature verification failed:`, error.message);
      
      // Log first and last 100 chars of body for debugging
      console.error(`[${requestId}] Body start:`, body.substring(0, 100));
      console.error(`[${requestId}] Body end:`, body.substring(body.length - 100));
      console.error(`[${requestId}] Body has \\r\\n:`, body.includes('\r\n'));
      console.error(`[${requestId}] Body has \\n:`, body.includes('\n'));
      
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
