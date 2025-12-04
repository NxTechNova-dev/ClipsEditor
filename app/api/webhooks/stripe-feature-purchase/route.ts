import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const endpointSecret = process.env.STRIPE_FEATURE_WEBHOOK_SECRET;

    if (!stripeKey || !endpointSecret) {
      console.error("Missing Stripe credentials");
      return NextResponse.json({ error: "Configuration error" }, { status: 500 });
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: "2025-03-31.basil" as any, // Cast to any to avoid type errors with custom version
    });

    const body = await request.text();
    const headersList = await headers();
    const sig = headersList.get('stripe-signature');

    if (!sig) {
      return NextResponse.json({ error: "No signature" }, { status: 400 });
    }

    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(body, sig, endpointSecret);
    } catch (err: any) {
      console.error(`Webhook signature verification failed.`, err.message);
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    // Handle the event
    switch (event.type) {
      case 'checkout.session.completed':
        const session = event.data.object as Stripe.Checkout.Session;

        if (session.metadata?.featureKey) {
          await handleFeaturePurchase(session);
        }
        break;

      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error("Error processing webhook:", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}

async function handleFeaturePurchase(session: Stripe.Checkout.Session) {
  try {
    const { userId, featureKey, quantity, creditsToAdd } = session.metadata!;
    const quantityNum = parseInt(quantity);
    const creditsNum = parseInt(creditsToAdd);

    // Get the feature pricing details
    const featurePricing = await prisma.featurePricing.findUnique({
      where: { featureKey }
    });

    if (!featurePricing) {
      throw new Error(`Feature pricing not found for key: ${featureKey}`);
    }

    // Calculate total cost
    const totalCost = featurePricing.price * quantityNum;

    // Create the purchase record
    const purchase = await prisma.userFeaturePurchase.create({
      data: {
        userId,
        featureKey,
        quantity: quantityNum,
        totalPrice: totalCost,
        stripePaymentId: session.payment_intent as string,
      }
    });

    // Add credits to user account based on feature type
    if (creditsNum > 0) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { credits: true }
      });

      if (user) {
        await prisma.user.update({
          where: { id: userId },
          data: {
            credits: {
              increment: creditsNum
            }
          }
        });
      }
    }

    // Handle special feature types that need additional processing
    switch (featureKey) {
      case 'storage_upgrade':
        // Add storage capacity (quantity = GB to add)
        await prisma.user.update({
          where: { id: userId },
          data: {
            storageLimit: {
              increment: quantityNum * 1024 * 1024 * 1024 // Convert GB to bytes
            }
          }
        });
        break;

      case 'concurrent_slots':
        // Update concurrent processing slots
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { maxConcurrentRequests: true }
        });
        if (user) {
          await prisma.user.update({
            where: { id: userId },
            data: {
              maxConcurrentRequests: Math.max(user.maxConcurrentRequests || 1, quantityNum)
            }
          });
        }
        break;

      case 'extended_processing':
        // This could extend video length limits - implementation depends on your needs
        // For now, just log it
        console.log(`Extended processing purchased for user ${userId}: ${quantityNum} minutes`);
        break;

      default:
        // For credit-based features, credits were already added above
        break;
    }

    console.log(`Feature purchase processed: ${featureKey} x${quantityNum} for user ${userId}`);

  } catch (error: any) {
    console.error("Error processing feature purchase:", error);
    throw error;
  }
}
