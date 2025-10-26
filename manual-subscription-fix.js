// Direct database fix to create subscription for paid user
const { PrismaClient } = require('@prisma/client');

async function fixSubscription() {
  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL
      }
    }
  });

  try {
    const userId = 'cmh86tzf40000pm37yo0rturp';
    
    console.log('=== FIXING SUBSCRIPTION FOR USER ===\n');
    
    // Get user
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
    console.log('Has subscription record:', !!user.subscription);
    
    // Get first active plan
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { monthlyPrice: 'asc' }
    });
    
    if (plans.length === 0) {
      console.log('No active plans found!');
      return;
    }
    
    console.log('\nAvailable plans:');
    plans.forEach((p, i) => {
      console.log(`${i + 1}. ${p.name} - ${p.creditsAllowed} credits`);
    });
    
    // Use first plan as default (usually basic/starter)
    const plan = plans[0];
    console.log(`\nUsing plan: ${plan.name}`);
    
    // Update user to be subscribed
    await prisma.user.update({
      where: { id: userId },
      data: {
        isSubscribed: true,
        stripeCustomerId: user.stripeCustomerId || `manual_cus_${Date.now()}`,
        stripeSubscriptionId: user.stripeSubscriptionId || `manual_sub_${Date.now()}`,
        stripePriceId: user.stripePriceId || `manual_price_${Date.now()}`,
        stripeCurrentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
      }
    });
    
    console.log('\n✓ User updated to isSubscribed: true');
    
    // Create or update subscription record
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
          endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        }
      });
      console.log('✓ Subscription record updated');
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
          stripeSubscriptionId: user.stripeSubscriptionId || `manual_sub_${Date.now()}`,
          stripeCustomerId: user.stripeCustomerId || `manual_cus_${Date.now()}`,
          stripePriceId: user.stripePriceId || `manual_price_${Date.now()}`,
          stripeCurrentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        }
      });
      console.log('✓ Subscription record created');
    }
    
    // Verify
    const updated = await prisma.user.findUnique({
      where: { id: userId },
      include: { subscription: true }
    });
    
    console.log('\n=== VERIFICATION ===');
    console.log('isSubscribed:', updated?.isSubscribed);
    console.log('Subscription exists:', !!updated?.subscription);
    console.log('Credits allowed:', updated?.subscription?.creditsAllowed);
    console.log('Status:', updated?.subscription?.status);
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixSubscription();
