import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET() {
  console.log('==== STRIPE WEBHOOK TEST ENDPOINT ACCESSED ====');
  return NextResponse.json({
    status: 'ok',
    message: 'Stripe webhook endpoint is reachable',
    timestamp: new Date().toISOString(),
    endpoint: '/api/webhooks/stripe-test',
    env: {
      hasWebhookSecret: !!process.env.STRIPE_WEBHOOK_SECRET,
      webhookSecretPreview: process.env.STRIPE_WEBHOOK_SECRET?.substring(0, 15) + '...'
    }
  });
}

export async function POST(req: Request) {
  console.log('\n\n==== STRIPE WEBHOOK TEST POST RECEIVED ====');
  console.log('Timestamp:', new Date().toISOString());
  console.log('URL:', req.url);
  console.log('Method:', req.method);
  
  const headers: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    headers[key] = value;
  });
  console.log('Headers:', headers);
  
  const body = await req.text();
  console.log('Body length:', body.length);
  console.log('Body preview:', body.substring(0, 200));
  
  return NextResponse.json({
    received: true,
    timestamp: new Date().toISOString(),
    bodyLength: body.length,
    hasSignature: !!req.headers.get('stripe-signature')
  });
}
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET() {
  console.log('==== STRIPE WEBHOOK TEST ENDPOINT ACCESSED ====');
  return NextResponse.json({
    status: 'ok',
    message: 'Stripe webhook endpoint is reachable',
    timestamp: new Date().toISOString(),
    endpoint: '/api/webhooks/stripe-test',
    env: {
      hasWebhookSecret: !!process.env.STRIPE_WEBHOOK_SECRET,
      webhookSecretPreview: process.env.STRIPE_WEBHOOK_SECRET?.substring(0, 15) + '...'
    }
  });
}

export async function POST(req: Request) {
  console.log('\n\n==== STRIPE WEBHOOK TEST POST RECEIVED ====');
  console.log('Timestamp:', new Date().toISOString());
  console.log('URL:', req.url);
  console.log('Method:', req.method);
  
  const headers: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    headers[key] = value;
  });
  console.log('Headers:', headers);
  
  const body = await req.text();
  console.log('Body length:', body.length);
  console.log('Body preview:', body.substring(0, 200));
  
  return NextResponse.json({
    received: true,
    timestamp: new Date().toISOString(),
    bodyLength: body.length,
    hasSignature: !!req.headers.get('stripe-signature')
  });
}
