import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import Stripe from "stripe";

// Force dynamic rendering to avoid build-time errors
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Credit conversion rates for different add-ons
const CREDIT_CONVERSION_RATES = {
  'video_credits': 1, // 1:1 ratio for general video credits
  'ai_clip_credits': 1, // 1:1 ratio for clip-specific credits
  'faceless_credits': 1, // 1:1 ratio for faceless video credits
  'publishing_credits': 1, // 1:1 ratio for publishing credits
  'scheduling_credits': 1, // 1:1 ratio for scheduling credits
  'storage_upgrade': 0, // Storage doesn't consume credits
  'analytics_premium': 0, // Analytics is a feature flag
  'templates_premium': 0, // Templates is a feature flag
  'api_rate_upgrade': 0, // API upgrade is a feature flag
  'priority_support': 0, // Support is a feature flag
  'concurrent_slots': 0, // Processing slots don't consume credits
  'extended_processing': 0, // Extended processing doesn't consume credits
};

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      console.error("Missing STRIPE_SECRET_KEY");
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: "2025-03-31.basil",
    });

    const { featureKey, quantity } = await request.json();

    if (!featureKey || !quantity || quantity <= 0) {
      return NextResponse.json({ error: "Invalid request data" }, { status: 400 });
    }

    // Get the feature pricing details
    const featurePricing = await prisma.featurePricing.findUnique({
      where: { featureKey }
    });

    if (!featurePricing) {
      return NextResponse.json({ error: "Feature pricing not found" }, { status: 404 });
    }

    // Get or create Stripe customer
    let stripeCustomerId = session.user.stripeCustomerId;
    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: session.user.email!,
        name: session.user.name || undefined,
        metadata: {
          userId: session.user.id
        }
      });
      stripeCustomerId = customer.id;

      // Update user with Stripe customer ID
      await prisma.user.update({
        where: { id: session.user.id },
        data: { stripeCustomerId }
      });
    }

    // Ensure stripeCustomerId is defined
    if (!stripeCustomerId) {
      return NextResponse.json({ error: "Failed to create customer" }, { status: 500 });
    }

    // Create Stripe checkout session
    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      customer: stripeCustomerId!,
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `${featurePricing.name} (${quantity} ${featurePricing.unit})`,
              description: featurePricing.description || undefined,
            },
            unit_amount: Math.round(featurePricing.price * 100), // Convert to cents
          },
          quantity: quantity,
        },
      ],
      mode: 'payment',
      success_url: `${process.env.NEXTAUTH_URL}/dashboard?success=true&feature=${featureKey}`,
      cancel_url: `${process.env.NEXTAUTH_URL}/dashboard?canceled=true`,
      metadata: {
        userId: session.user.id,
        featureKey,
        quantity: quantity.toString(),
        creditsToAdd: (CREDIT_CONVERSION_RATES[featureKey as keyof typeof CREDIT_CONVERSION_RATES] * quantity).toString(),
      },
    };

    const checkoutSession = await stripe.checkout.sessions.create(sessionParams);

    return NextResponse.json({
      checkoutUrl: checkoutSession.url,
      sessionId: checkoutSession.id
    });

  } catch (error: unknown) {
    console.error("Error creating feature purchase checkout:", error);
    return NextResponse.json({ error: "Failed to create checkout session" }, { status: 500 });
  }
}
