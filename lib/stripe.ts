import Stripe from 'stripe';
import { prisma } from '@/lib/prisma';

// Type assertion to avoid TypeScript errors with the new model
const prismaAny = prisma as any;

// Initialize with empty values, will be replaced with actual settings
let stripeSecretKey = process.env.STRIPE_SECRET_KEY || '';
let stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

console.log('[Stripe] Initial env secret key exists:', !!stripeSecretKey);
console.log('[Stripe] Initial env secret key preview:', stripeSecretKey ? stripeSecretKey.substring(0, 8) + '...' : 'NOT SET');

console.log('[Stripe] Initial env webhook secret exists:', !!stripeWebhookSecret);
console.log('[Stripe] Initial env webhook secret preview:', stripeWebhookSecret ? stripeWebhookSecret.substring(0, 15) + '...' : 'NOT SET');

// Create Stripe instance only if we have a valid API key
function createStripeInstance(apiKey: string): Stripe | null {
  if (!apiKey || apiKey.trim() === '') {
    console.warn('Stripe API key is not available, Stripe instance will not be created');
    return null;
  }

  try {
    return new Stripe(apiKey, {
      apiVersion: '2023-10-16' as Stripe.LatestApiVersion,
      typescript: true,
    });
  } catch (error) {
    console.error('Failed to create Stripe instance:', error);
    return null;
  }
}

// Create initial Stripe instance (may be null)
export let stripe = createStripeInstance(stripeSecretKey);

export let webhookSecret = stripeWebhookSecret;

// Function to initialize Stripe with database settings
export async function initializeStripe() {
  const envSecretKey = process.env.STRIPE_SECRET_KEY;
  const envWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  console.log('[Stripe Init] Starting initialization...');
  console.log('[Stripe Init] Env secret key available:', !!envSecretKey);
  console.log('[Stripe Init] Env webhook secret available:', !!envWebhookSecret);

  if (!process.env.DATABASE_URL) {
    console.warn('[Stripe Init] DATABASE_URL is not defined. Skipping database initialization.');
    return;
  }

  try {
    // Get the latest app settings
    const settings = await prismaAny.appSettings.findFirst({
      orderBy: { createdAt: 'desc' }
    });

    if (settings) {
      console.log('[Stripe Init] AppSettings found');
      console.log('[Stripe Init] Has stripeSecretKey:', !!settings.stripeSecretKey);
      console.log('[Stripe Init] Has stripeWebhookSecret:', !!settings.stripeWebhookSecret);

      // Use database settings if available
      if (settings.stripeSecretKey) {
        stripeSecretKey = settings.stripeSecretKey;

        // Update the Stripe instance with the new key
        stripe = createStripeInstance(stripeSecretKey);

        if (stripe) {
          console.log('[Stripe Init] ✓ Stripe client initialized with database settings');
        }
      } else if (envSecretKey) {
        stripeSecretKey = envSecretKey;
        if (!stripe) {
          stripe = createStripeInstance(stripeSecretKey);
        }
        if (stripe) {
          console.log('[Stripe Init] ⚠️ Stripe client initialized with environment secret key (DB empty)');
        }
      }

      if (settings.stripeWebhookSecret) {
        webhookSecret = settings.stripeWebhookSecret;
        console.log('[Stripe Init] ✓ Webhook secret loaded from database');
        console.log('[Stripe Init] DB webhook secret preview:', webhookSecret.substring(0, 15) + '...');
      } else if (envWebhookSecret) {
        webhookSecret = envWebhookSecret;
        console.log('[Stripe Init] ⚠️ Using webhook secret from environment variables (DB empty)');
        console.log('[Stripe Init] Env webhook secret preview:', webhookSecret.substring(0, 15) + '...');
      } else {
        console.error('[Stripe Init] ❌ No webhook secret in database or environment!');
      }
    } else {
      console.warn('[Stripe Init] ⚠️ No AppSettings found in database');
      if (envSecretKey) {
        stripeSecretKey = envSecretKey;
        if (!stripe) {
          stripe = createStripeInstance(stripeSecretKey);
        }
        if (stripe) {
          console.log('[Stripe Init] Stripe client initialized with environment secret key');
        }
      } else {
        console.error('[Stripe Init] ❌ No Stripe secret key available from database or environment!');
      }
      if (envWebhookSecret) {
        webhookSecret = envWebhookSecret;
        console.log('[Stripe Init] Using webhook secret from environment variables');
        console.log('[Stripe Init] Env webhook secret preview:', webhookSecret.substring(0, 15) + '...');
      } else {
        console.error('[Stripe Init] ❌ No webhook secret available!');
      }
    }

    // Final check
    console.log('[Stripe Init] Final webhook secret status:', !!webhookSecret);
    if (!webhookSecret || webhookSecret === '') {
      console.error('[Stripe Init] ❌ CRITICAL: Webhook secret is empty!');
      console.error('[Stripe Init] Check: 1) Railway env vars, 2) AppSettings in database');
    }
  } catch (error) {
    console.error('[Stripe Init] Failed to initialize Stripe with database settings:', error);
    console.log('[Stripe Init] Using environment variables as fallback');
    if (envWebhookSecret) {
      webhookSecret = envWebhookSecret;
      console.log('[Stripe Init] Fallback webhook secret preview:', webhookSecret.substring(0, 15) + '...');
    }
  }
}

// Helper function to ensure Stripe is available
export function ensureStripe(): Stripe {
  if (!stripe) {
    throw new Error('Stripe is not initialized. Please check your Stripe configuration.');
  }
  return stripe;
}

// Initialize Stripe on import (but don't fail if it's not available)
if (typeof window === 'undefined') {
  // Only initialize during server-side execution, not during build
  // Check for various build environment indicators
  const isBuild = process.env.NEXT_PHASE === 'phase-production-build' ||
    process.env.npm_lifecycle_event === 'build' ||
    process.env.CI === 'true' && !process.env.STRIPE_SECRET_KEY; // If CI but no key, likely a build/test run

  if (!isBuild) {
    initializeStripe().catch(console.error);
  } else {
    console.log('[Stripe] Checking for build environment... detected. Skipping strict initialization.');
  }
} 
