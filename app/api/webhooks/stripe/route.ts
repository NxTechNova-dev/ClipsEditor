import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createHmac } from 'crypto';
import { db } from '@/lib/db';
import { webhookSecret, initializeStripe, ensureStripe } from '@/lib/stripe';
import { updateSubscriptionRecordsDirect } from '@/lib/stripe-helpers/subscription-direct';

// Force dynamic rendering and disable static optimization
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

let stripe: Stripe;

export async function POST(req: Request) {
  const requestId = `webhook_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  try {
    // Read raw body bytes immediately to preserve Stripe signature integrity
    const rawBody = await req.arrayBuffer();
    const bodyBuffer = Buffer.from(rawBody);
    const signature = req.headers.get('stripe-signature');
    
    console.log(`\n\n========================================`);
    console.log(`==== STRIPE WEBHOOK RECEIVED [${requestId}] ====`);
    console.log(`========================================`);
    console.log(`[${requestId}] Timestamp: ${new Date().toISOString()}`);
    console.log(`[${requestId}] Request URL: ${req.url}`);
    console.log(`[${requestId}] Body length:`, bodyBuffer.byteLength);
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

    const secret = webhookSecret?.trim();
    console.log(`[${requestId}] Webhook secret available:`, !!secret);
    console.log(`[${requestId}] Webhook secret preview:`, secret ? `${secret.substring(0, 8)}...` : 'N/A');
    
    if (!secret) {
      console.error(`[${requestId}] CRITICAL: No webhook secret!`);
      console.error(`[${requestId}] Env STRIPE_WEBHOOK_SECRET:`, !!process.env.STRIPE_WEBHOOK_SECRET);
      return new NextResponse('Webhook secret not configured', { status: 500 });
    }

    let event: Stripe.Event;

    try {
      // Stripe requires the exact raw body bytes for signature verification
      event = stripe.webhooks.constructEvent(bodyBuffer, signature, secret, 300);
      console.log(`[${requestId}] ✓ Signature verified`);
      console.log(`[${requestId}] Event type:`, event.type);
    } catch (error: any) {
      console.error(`[${requestId}] ✗ Signature verification failed:`, error.message);
      
      const bodyString = bodyBuffer.toString('utf8');
      console.error(`[${requestId}] Body start:`, bodyString.substring(0, 100));
      console.error(`[${requestId}] Body end:`, bodyString.substring(bodyString.length - 100));
      console.error(`[${requestId}] Body has \\r\\n:`, bodyString.includes('\r\n'));
      console.error(`[${requestId}] Body has \\n:`, bodyString.includes('\n'));

      try {
        const segments = signature?.split(',') ?? [];
        const timestampSegment = segments.find((part) => part.trim().startsWith('t='));
        const v1Segment = segments.find((part) => part.trim().startsWith('v1='));

        if (timestampSegment && v1Segment) {
          const timestamp = timestampSegment.split('=')[1];
          const providedV1 = v1Segment.split('=')[1];
          const payloadToSign = `${timestamp}.${bodyString}`;
          const computedV1 = createHmac('sha256', secret).update(payloadToSign).digest('hex');

          console.error(`[${requestId}] Signature timestamp: ${timestamp}`);
          console.error(`[${requestId}] Provided v1 signature: ${providedV1}`);
          console.error(`[${requestId}] Locally computed v1: ${computedV1}`);
          console.error(`[${requestId}] Signatures match:`, computedV1 === providedV1);
        } else {
          console.error(`[${requestId}] Unable to parse stripe-signature header for diagnostics.`);
        }
      } catch (diagnosticsError) {
        console.error(`[${requestId}] Failed to compute diagnostic HMAC:`, diagnosticsError);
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
