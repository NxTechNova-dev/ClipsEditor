import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json({
    message: 'Webhook endpoint is reachable',
    timestamp: new Date().toISOString(),
    env: {
      hasWebhookSecret: !!process.env.STRIPE_WEBHOOK_SECRET,
      hasStripeKey: !!process.env.STRIPE_SECRET_KEY
    }
  });
}

export async function POST(req: Request) {
  console.log('\n\n==== WEBHOOK TEST HIT ====');
  console.log('Method:', req.method);
  console.log('URL:', req.url);
  console.log('Headers:', Object.fromEntries(req.headers.entries()));
  
  const body = await req.text();
  console.log('Body length:', body.length);
  console.log('Body preview:', body.substring(0, 200));
  
  return NextResponse.json({
    received: true,
    timestamp: new Date().toISOString()
  });
}
