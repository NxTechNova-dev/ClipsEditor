// Redirect to the actual webhook handler
// This is because Stripe is configured to call /api/webhooks/stripe
// but our handler is at /api/stripe/webhook

export { POST } from '@/app/api/stripe/webhook/route';
export { runtime } from '@/app/api/stripe/webhook/route';
