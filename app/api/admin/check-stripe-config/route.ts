import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const settings = await prisma.appSettings.findFirst({
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({
      hasSettings: !!settings,
      hasStripeSecretKey: !!settings?.stripeSecretKey,
      hasStripeWebhookSecret: !!settings?.stripeWebhookSecret,
      hasStripePublishableKey: !!settings?.stripePublishableKey,
      stripeLiveMode: settings?.stripeLiveMode,
      webhookSecretPreview: settings?.stripeWebhookSecret 
        ? settings.stripeWebhookSecret.substring(0, 15) + '...'
        : 'NOT SET',
      secretKeyPreview: settings?.stripeSecretKey
        ? settings.stripeSecretKey.substring(0, 15) + '...'
        : 'NOT SET',
      envWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET 
        ? process.env.STRIPE_WEBHOOK_SECRET.substring(0, 15) + '...'
        : 'NOT SET',
      envSecretKey: process.env.STRIPE_SECRET_KEY
        ? process.env.STRIPE_SECRET_KEY.substring(0, 15) + '...'
        : 'NOT SET'
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to check Stripe config', details: error.message },
      { status: 500 }
    );
  }
}
