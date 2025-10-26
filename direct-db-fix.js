require('dotenv').config({ path: '.env.local' });
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL || "postgresql://postgres:xqPAyRMlbYIkHqmHcTHTZvCqGPJZHBmg@autorack.proxy.rlwy.net:46489/railway"
    }
  }
});

async function fixUserSubscription() {
  try {
    const userId = 'cmh86tzf40000pm37yo0rturp';
    const planId = 'cmgz8xv8o000qp037da9vo7ly'; // Standard plan from logs
    
    console.log('=== DIRECT DATABASE FIX ===\n');
    
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { subscription: true }
    });
    
    if (!user) {
      console.log('User not found!');
      return;
    }
    
    console.log('User:', user.email);
    console.log('Current isSubscribed:', user.isSubscribed);
    
    const plan = await prisma.subscriptionPlan.findUnique({
      where: { id: planId }
    });
    
    if (!plan) {
      console.log('Plan not found!');
      return;
    }
    
    console.log('Plan:', plan.name, 'Credits:', plan.creditsAllowed);
    
    // Update user
    await prisma.user.update({
      where: { id: userId },
      data: {
        isSubscribed: true,
        stripeCustomerId: user.stripeCustomerId || `temp_cus_${Date.now()}`,
        stripeSubscriptionId: user.stripeSubscriptionId || `temp_sub_${Date.now()}`,
        stripePriceId: user.stripePriceId || `temp_price_${Date.now()}`,
        stripeCurrentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    });
    
    console.log('✓ User updated to isSubscribed: true');
    
    // Create or update subscription
    if (user.subscription) {
      await prisma.subscription.update({
        where: { id: user.subscription.id },
        data: {
          status: 'active',
          planId: plan.id,
          plan: plan.name.toLowerCase().replace(/\s+/g, '_'),
          creditsAllowed: plan.creditsAllowed,
          creditsUsed: 0,
          additionalCredits: 0,
          minutesAllowed: plan.minutesAllowed,
          minutesUsed: 0,
          endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          stripeCurrentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        }
      });
      console.log('✓ Subscription updated');
    } else {
      await prisma.subscription.create({
        data: {
          userId: userId,
          status: 'active',
          planId: plan.id,
          plan: plan.name.toLowerCase().replace(/\s+/g, '_'),
          creditsAllowed: plan.creditsAllowed,
          creditsUsed: 0,
          additionalCredits: 0,
          minutesAllowed: plan.minutesAllowed,
          minutesUsed: 0,
          startDate: new Date(),
          endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          stripeSubscriptionId: user.stripeSubscriptionId || `temp_sub_${Date.now()}`,
          stripeCustomerId: user.stripeCustomerId || `temp_cus_${Date.now()}`,
          stripePriceId: user.stripePriceId || `temp_price_${Date.now()}`,
          stripeCurrentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        }
      });
      console.log('✓ Subscription created');
    }
    
    const verify = await prisma.user.findUnique({
      where: { id: userId },
      include: { subscription: true }
    });
    
    console.log('\n=== VERIFICATION ===');
    console.log('isSubscribed:', verify?.isSubscribed);
    console.log('Has subscription:', !!verify?.subscription);
    console.log('Credits:', verify?.subscription?.creditsAllowed);
    console.log('Status:', verify?.subscription?.status);
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixUserSubscription();
