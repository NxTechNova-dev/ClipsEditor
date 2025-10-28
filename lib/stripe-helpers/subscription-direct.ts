/**
 * Direct database operations for subscription management
 * This file avoids layers of abstraction for more reliable database operations
 */

import { db } from '@/lib/db';

// Use the singleton Prisma client to avoid duplicate connections
const prisma = db;

/**
 * Updates user and subscription records using direct database operations
 * This bypasses layers of abstraction for more reliable updates
 */
export async function updateSubscriptionRecordsDirect(
  userId: string,
  subscriptionId: string,
  customerId: string,
  priceId: string,
  periodEnd: number,
  planId: string,
  status: string,
  creditsAllowed: number = 0,
  planName?: string
) {
  console.log('==== DIRECT DATABASE UPDATE STARTING ====');
  console.log(`User ID: ${userId}, Subscription: ${subscriptionId}, Plan: ${planId}`);
  console.log(`Status: ${status}, Period End: ${new Date(periodEnd * 1000).toISOString()}`);
  console.log(`Credits Allowed: ${creditsAllowed}`);

  try {
    return await prisma.$transaction(async (tx) => {
      // 0. Check if user exists first
      const user = await tx.user.findUnique({  where: { id: userId },
        include: { subscription: true }
      });

      if (!user) {
        console.error(`User not found: ${userId}`);
        throw new Error(`User not found: ${userId}`);
      }

      console.log(`User found: ${user.id}, Email: ${user.email}`);
      console.log(`User current isSubscribed status: ${user.isSubscribed}`);
      console.log(`User has existing subscription record: ${!!user.subscription}`);

      // 1. Get SubscriptionPlan details to use the human-readable name and credits
      let subscriptionPlanName = planName || 'Unknown Plan';
      let actualCreditsAllowed = creditsAllowed;
      let actualMinutesAllowed = 0; // Legacy field for backward compatibility
      
      try {
        const plan = await tx.subscriptionPlan.findUnique({
          where: { id: planId }
        });
        
        if (plan) {
          subscriptionPlanName = plan.name;
          // Use plan's creditsAllowed if not explicitly provided
          if (!creditsAllowed || creditsAllowed === 0) {
            actualCreditsAllowed = plan.creditsAllowed || 0;
          }
          // Set legacy minutes for backward compatibility
          actualMinutesAllowed = plan.minutesAllowed || 0;
          console.log(`Found plan: ${plan.id}, Name: ${plan.name}, Credits: ${actualCreditsAllowed}, Minutes (legacy): ${actualMinutesAllowed}`);
        } else {
          console.warn(`Subscription plan not found with ID: ${planId}, using provided values`);
        }
      } catch (planError) {
        console.warn(`Error fetching subscription plan: ${planError}`);
        // Continue with the process using the provided values
      }

      // 2. Update the user record - ALWAYS set isSubscribed to true for active/trialing status
      const shouldBeSubscribed = ['active', 'trialing'].includes(status);
      
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscriptionId,
          stripePriceId: priceId,
          stripeCurrentPeriodEnd: new Date(periodEnd * 1000),
          isSubscribed: shouldBeSubscribed,
        }
      });

      console.log(`Updated user: ${userId}, isSubscribed set to: ${shouldBeSubscribed}`);

      // 3. Find existing subscription for this user
      const existingSubscription = user.subscription || await tx.subscription.findFirst({
        where: { userId }
      });
      
      if (existingSubscription) {
        console.log(`Updating existing subscription: ${existingSubscription.id}`);
        
        // Update the existing subscription
        const updated = await tx.subscription.update({
          where: { id: existingSubscription.id },
          data: {
            stripeSubscriptionId: subscriptionId,
            stripeCustomerId: customerId,
            stripePriceId: priceId,
            stripeCurrentPeriodEnd: new Date(periodEnd * 1000),
            endDate: new Date(periodEnd * 1000),
            planId: planId,
            plan: subscriptionPlanName,
            status: status,
            minutesAllowed: actualMinutesAllowed,
            creditsAllowed: actualCreditsAllowed,
            creditsUsed: 0, // Reset credits on subscription renewal/update
          }
        });
        
        console.log(`Subscription updated: ${updated.id} with plan: ${updated.plan}, status: ${updated.status}`);
        
        // ✅ CRITICAL FIX: Create PLAN credit transaction for renewal/upgrade
        console.log(`Creating PLAN credit transaction for ${actualCreditsAllowed} credits (renewal)`);
        await tx.creditTransaction.create({
          data: {
            userId: userId,
            type: 'PLAN',
            amount: actualCreditsAllowed,
            description: `Subscription renewal credits: ${subscriptionPlanName}`,
            createdAt: new Date(),
          }
        });
        console.log(`✓ Credit transaction created for ${actualCreditsAllowed} credits`);
        
        return { user: updatedUser, subscription: updated, isNew: false };
      } else {
        console.log(`Creating new subscription for user: ${userId}`);
        
        // Create a new subscription record
        const created = await tx.subscription.create({
          data: {
            userId: userId,
            plan: subscriptionPlanName,
            status: status,
            stripeSubscriptionId: subscriptionId,
            stripeCustomerId: customerId,
            stripePriceId: priceId,
            stripeCurrentPeriodEnd: new Date(periodEnd * 1000),
            endDate: new Date(periodEnd * 1000),
            planId: planId,
            minutesAllowed: actualMinutesAllowed,
            minutesUsed: 0,
            creditsAllowed: actualCreditsAllowed,
            creditsUsed: 0,
            additionalCredits: 0,
            startDate: new Date(),
          }
        });
        
        console.log(`New subscription created: ${created.id} with plan: ${created.plan}, status: ${created.status}`);
        
        // ✅ CRITICAL FIX: Create PLAN credit transaction so credits are available
        console.log(`Creating PLAN credit transaction for ${actualCreditsAllowed} credits`);
        await tx.creditTransaction.create({
          data: {
            userId: userId,
            type: 'PLAN',
            amount: actualCreditsAllowed,
            description: `Subscription plan credits: ${subscriptionPlanName}`,
            createdAt: new Date(),
          }
        });
        console.log(`✓ Credit transaction created for ${actualCreditsAllowed} credits`);
        
        return { user: updatedUser, subscription: created, isNew: true };
      }
    }, {
      maxWait: 10000, // 10 seconds
      timeout: 30000, // 30 seconds
    });
  } catch (error) {
    console.error('Transaction failed:', error);
    throw error;
  }
}

/**
 * Updates subscription records based on invoice payment using direct database operations
 */
export async function updateSubscriptionFromInvoiceDirect(
  subscriptionId: string,
  priceId: string,
  periodEnd: number,
  status: string
) {
  console.log(`==== DIRECT DATABASE UPDATE for INVOICE: ${subscriptionId} ====`);
  
  try {
    // Update user record
    const userUpdate = await prisma.user.updateMany({
      where: { 
        stripeSubscriptionId: subscriptionId 
      },
      data: {
        stripePriceId: priceId,
        stripeCurrentPeriodEnd: new Date(periodEnd * 1000),
        isSubscribed: true, // Ensure this is set to true
      }
    });
    
    console.log(`Updated ${userUpdate.count} user records`);
    
    // Update subscription record
    const subscriptionUpdate = await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscriptionId },
      data: {
        stripePriceId: priceId,
        stripeCurrentPeriodEnd: new Date(periodEnd * 1000),
        endDate: new Date(periodEnd * 1000), // Set endDate based on periodEnd
        status: status,
      }
    });
    
    console.log(`Updated ${subscriptionUpdate.count} subscription records`);
    return { userCount: userUpdate.count, subscriptionCount: subscriptionUpdate.count };
  } catch (error) {
    console.error('Failed to update subscription from invoice:', error);
    throw error;
  }
} 