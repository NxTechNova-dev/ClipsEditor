# Test Payment Flow

After Railway deployment completes:

1. Go to https://editur-ai-production.up.railway.app/dashboard/pricing
2. Click Subscribe on any plan
3. Use test card: 4242 4242 4242 4242
4. Any future date and any CVC
5. Complete payment

Expected logs in Railway (check immediately after payment):
```
[Stripe Init] Env webhook secret available: true
[webhook_xxxxx] ==== STRIPE WEBHOOK HANDLER STARTED ====
[webhook_xxxxx] ✓ Webhook signature verified successfully
[webhook_xxxxx] ✓ Webhook received: checkout.session.completed
==== DIRECT DATABASE OPERATION SUCCESSFUL ====
User isSubscribed: true
```

If logs show webhook handler starting, the fix is working.
If no webhook logs appear, check Stripe Dashboard webhook delivery status.
