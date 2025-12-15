import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import * as bcrypt from 'bcryptjs';

// Default secret if env var is missing (only for convenience, should be set in prod)
const SETUP_SECRET = process.env.SETUP_SECRET_KEY || 'editur-setup-2025';

// Types for feature config matching seed.ts logic
type FeatureKey =
    | 'ai_clip_generation' | 'short_to_short' | 'templates_library' | 'storage_management'
    | 'social_accounts' | 'faceless_video' | 'auto_broll' | 'direct_publishing'
    | 'schedule_publishing' | 'analytics_dashboard' | 'api_access' | 'priority_support';

type PlanFeatureInput = {
    key: string;
    enabled?: boolean;
    config?: Record<string, any>;
};

// Simplified seed functions replicated from seed.ts
async function upsertPlan(
    planId: string,
    data: any,
    featureConfig: PlanFeatureInput[],
    logs: string[]
) {
    logs.push(`Processing plan: ${data.name}...`);

    const plan = await prisma.subscriptionPlan.upsert({
        where: { id: planId },
        create: { ...data, id: planId },
        update: data,
    });

    // We can't easily sync features without the external registry file access safely in this route context without importing complex logic.
    // For this "Emergency Setup" route, we will focus on:
    // 1. Creating the Plans (so references exist)
    // 2. Creating the Admin User
    // 3. Assigning the Subscription

    // We will SKIP the complex dynamic feature syncing here to avoid errors if registry files are missing in build.
    // The plans will exist, which is enough to creating the Subscription.

    logs.push(`✅ Plan upserted: ${plan.name} (${plan.id})`);
    return plan;
}

export async function POST(req: Request) {
    const logs: string[] = [];

    try {
        const body = await req.json();
        const key = body.key;
        const type = body.type;

        if (key !== SETUP_SECRET) {
            return NextResponse.json({ error: 'Invalid setup secret key' }, { status: 401 });
        }

        if (type === 'test_connection') {
            try {
                await prisma.$queryRaw`SELECT 1`;
                logs.push("✅ Database connection successful!");
                logs.push("✅ Able to execute raw SQL queries.");
                const userCount = await prisma.user.count();
                logs.push(`ℹ️ Current user count: ${userCount}`);
                return NextResponse.json({ success: true, logs });
            } catch (e: any) {
                logs.push(`❌ Connection failed: ${e.message}`);
                return NextResponse.json({ error: 'Connection failed', logs }, { status: 500 });
            }
        }

        if (type === 'admin') {
            logs.push("🚀 Starting Admin Seeding Process...");

            // 1. Create Basic Plans (Simplified)
            // We need these IDs to exist for the subscription relation
            const lifetimePlan = await prisma.subscriptionPlan.upsert({
                where: { id: 'lifetime' },
                create: {
                    id: 'lifetime',
                    name: 'Lifetime Admin',
                    description: 'Unlimited access for administrators',
                    monthlyPrice: 0,
                    yearlyPrice: 0,
                    lifetimePrice: 0,
                    isLifetime: true,
                    minutesAllowed: 999999,
                    creditsAllowed: 999999,
                    maxFileSize: 10000,
                    maxConcurrentRequests: 50,
                    storageLimit: 1000,
                    isActive: true,
                    features: ['Unlimited Access']
                },
                update: {
                    name: 'Lifetime Admin' // simple update to ensure it exists
                }
            });
            logs.push(`✅ Lifetime Plan ensured: ${lifetimePlan.id}`);

            // 2. Create Admin User
            const adminEmail = 'admin@admin.com';
            let adminUser = await prisma.user.findUnique({
                where: { email: adminEmail }
            });

            if (!adminUser) {
                logs.push("Creating new admin user...");
                const hashedPassword = await bcrypt.hash('123456789', 10);
                adminUser = await prisma.user.create({
                    data: {
                        name: 'Admin User',
                        email: adminEmail,
                        password: hashedPassword,
                        role: 'ADMIN',
                        updatedAt: new Date(),
                        createdAt: new Date()
                    }
                });
                logs.push(`✅ Admin user created: ${adminUser.id}`);
            } else {
                logs.push(`ℹ️ Admin user already exists: ${adminUser.id}`);
                // Ensure role is ADMIN
                if (adminUser.role !== 'ADMIN') {
                    await prisma.user.update({
                        where: { id: adminUser.id },
                        data: { role: 'ADMIN' }
                    });
                    logs.push("✅ Updated existing user role to ADMIN");
                }
            }

            // 3. Assign Subscription
            const existingSub = await prisma.subscription.findUnique({
                where: { userId: adminUser.id }
            });

            if (!existingSub) {
                await prisma.subscription.create({
                    data: {
                        userId: adminUser.id,
                        planId: lifetimePlan.id,
                        plan: lifetimePlan.name,
                        status: 'active',
                        startDate: new Date(),
                        minutesAllowed: 999999,
                        creditsAllowed: 999999,
                        stripePriceId: 'price_lifetime',
                        stripeCurrentPeriodEnd: new Date('2099-12-31')
                    }
                });

                await prisma.user.update({
                    where: { id: adminUser.id },
                    data: { isSubscribed: true, credits: 999999 }
                });

                logs.push("✅ Assigned lifetime subscription to admin");
            } else {
                logs.push("ℹ️ Admin already has a subscription");
            }

            logs.push("✨ Admin seeding process completed successfully!");
            return NextResponse.json({ success: true, logs });
        }

        return NextResponse.json({ error: 'Invalid seed type' }, { status: 400 });

    } catch (error: any) {
        console.error("Setup API Error:", error);
        logs.push(`❌ Critical Error: ${error.message}`);
        return NextResponse.json({
            error: 'Internal Server Error',
            details: error.message,
            logs
        }, { status: 500 });
    }
}
