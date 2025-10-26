const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkWebhookConfig() {
  try {
    console.log('=== CHECKING WEBHOOK CONFIGURATION ===\n');
    
    // Check AppSettings
    const settings = await prisma.appSettings.findFirst({
      orderBy: { createdAt: 'desc' }
    });
    
    console.log('AppSettings found:', !!settings);
    if (settings) {
      console.log('Stripe Secret Key exists:', !!settings.stripeSecretKey);
      console.log('Stripe Webhook Secret exists:', !!settings.stripeWebhookSecret);
      console.log('Stripe Publishable Key exists:', !!settings.stripePublishableKey);
      console.log('Stripe Live Mode:', settings.stripeLiveMode);
      
      if (settings.stripeWebhookSecret) {
        console.log('\nWebhook Secret (first 15 chars):', settings.stripeWebhookSecret.substring(0, 15) + '...');
      }
    }
    
    // Check user subscription status
    console.log('\n=== CHECKING USER SUBSCRIPTION ===\n');
    const user = await prisma.user.findUnique({
      where: { id: 'cmh86tzf40000pm37yo0rturp' },
      include: { subscription: true }
    });
    
    if (user) {
      console.log('User found:', user.email);
      console.log('User isSubscribed:', user.isSubscribed);
      console.log('User stripeCustomerId:', user.stripeCustomerId);
      console.log('User stripeSubscriptionId:', user.stripeSubscriptionId);
      console.log('User stripePriceId:', user.stripePriceId);
      console.log('User stripeCurrentPeriodEnd:', user.stripeCurrentPeriodEnd);
      console.log('\nSubscription record exists:', !!user.subscription);
      
      if (user.subscription) {
        console.log('Subscription ID:', user.subscription.id);
        console.log('Subscription status:', user.subscription.status);
        console.log('Subscription plan:', user.subscription.plan);
        console.log('Subscription planId:', user.subscription.planId);
        console.log('Subscription creditsAllowed:', user.subscription.creditsAllowed);
        console.log('Subscription creditsUsed:', user.subscription.creditsUsed);
      }
    } else {
      console.log('User not found');
    }
    
    // Check subscription plans
    console.log('\n=== CHECKING SUBSCRIPTION PLANS ===\n');
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        creditsAllowed: true,
        minutesAllowed: true
      }
    });
    
    console.log('Active plans:', plans.length);
    plans.forEach(plan => {
      console.log(`\nPlan: ${plan.name}`);
      console.log(`  ID: ${plan.id}`);
      console.log(`  Credits: ${plan.creditsAllowed}`);
      console.log(`  Minutes (legacy): ${plan.minutesAllowed}`);
    });
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkWebhookConfig();
