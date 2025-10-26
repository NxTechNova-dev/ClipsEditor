import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { webhookSecret } = await req.json();
    
    if (!webhookSecret || !webhookSecret.startsWith('whsec_')) {
      return NextResponse.json({ error: 'Invalid webhook secret format' }, { status: 400 });
    }

    console.log('Updating Stripe webhook secret in database...');
    
    const settings = await prisma.appSettings.findFirst({
      orderBy: { createdAt: 'desc' }
    });
    
    let result;
    if (settings) {
      result = await prisma.appSettings.update({
        where: { id: settings.id },
        data: { stripeWebhookSecret: webhookSecret }
      });
      console.log('✓ Updated existing AppSettings');
    } else {
      result = await prisma.appSettings.create({
        data: { stripeWebhookSecret: webhookSecret }
      });
      console.log('✓ Created new AppSettings');
    }
    
    return NextResponse.json({
      success: true,
      message: 'Webhook secret updated',
      preview: webhookSecret.substring(0, 15) + '...'
    });
  } catch (error: any) {
    console.error('Error updating webhook secret:', error);
    return NextResponse.json(
      { error: 'Failed to update webhook secret', details: error.message },
      { status: 500 }
    );
  }
}
