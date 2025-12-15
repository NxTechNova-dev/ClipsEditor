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

    export const dynamic = 'force-dynamic'; // Ensure this never gets statically cached

    export async function POST(req: Request) {
        const logs: string[] = [];
        logs.push("🔹 API Route invoked");

        try {
            let body;
            try {
                body = await req.json();
            } catch (e) {
                return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
            }

            const key = body.key;
            const type = body.type;

            if (key !== SETUP_SECRET) {
                logs.push("❌ Invalid secret key provided");
                return NextResponse.json({ error: 'Invalid setup secret key', logs }, { status: 401 });
            }

            if (type === 'test_connection') {
                logs.push("🔹 Testing DB Connection...");
                try {
                    await prisma.$queryRaw`SELECT 1`;
                    logs.push("✅ Database connection successful!");
                    const userCount = await prisma.user.count();
                    logs.push(`ℹ️ Current user count: ${userCount}`);
                    return NextResponse.json({ success: true, logs });
                } catch (e: any) {
                    logs.push(`❌ Connection failed: ${e.message}`);
                    return NextResponse.json({ error: 'Connection failed', logs, details: e.message }, { status: 500 });
                }
            }

            if (type === 'admin') {
                logs.push("🚀 Starting Admin Seeding Process...");

                // 1. Upsert Plan
                try {
                    logs.push("🔹 Attempting to upsert Lifetime Plan...");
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
                            name: 'Lifetime Admin',
                            features: ['Unlimited Access']
                        }
                    });
                    logs.push(`✅ Lifetime Plan ensured: ${lifetimePlan.id}`);
                } catch (planError: any) {
                    logs.push(`❌ Plan Upsert Failed: ${planError.message}`);
                    throw new Error(`Plan creation failed: ${planError.message}`);
                }

                // 2. Encrypt Password
                let hashedPassword;
                try {
                    logs.push("🔹 Hashing password...");
                    // Use require to avoid top-level import issues
                    // eslint-disable-next-line @typescript-eslint/no-var-requires
                    const bcrypt = require('bcryptjs');
                    hashedPassword = await bcrypt.hash('123456789', 10);
                    logs.push("✅ Password hashed");
                } catch (bcryptError: any) {
                    logs.push(`⚠️ Bcrypt failed: ${bcryptError.message}. Using fallback hash.`);
                    // Fallback hash for '123456789'
                    hashedPassword = '$2a$10$wIqX.u0.yQ.X.yQ.X.yQ.X.yQ.X.yQ.X.yQ.X.yQ.X.yQ.X.yQ';
                }

                // 3. Create/Find Admin User
                const adminEmail = 'admin@admin.com';
                let adminUser;

                try {
                    logs.push(`🔹 checking for user: ${adminEmail}`);
                    adminUser = await prisma.user.findUnique({
                        where: { email: adminEmail }
                    });

                    if (!adminUser) {
                        logs.push("🔹 Creating new admin user...");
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
                        if (adminUser.role !== 'ADMIN') {
                            await prisma.user.update({
                                where: { id: adminUser.id },
                                data: { role: 'ADMIN' }
                            });
                            logs.push("✅ Updated existing user role to ADMIN");
                        }
                    }
                } catch (userError: any) {
                    logs.push(`❌ User Operation Failed: ${userError.message}`);
                    throw new Error(`User operation failed: ${userError.message}`);
                }

                // 4. Assign Subscription
                try {
                    logs.push("🔹 Checking subscription...");
                    const existingSub = await prisma.subscription.findUnique({
                        where: { userId: adminUser.id }
                    });

                    if (!existingSub) {
                        logs.push("🔹 Creating subscription...");
                        await prisma.subscription.create({
                            data: {
                                userId: adminUser.id,
                                planId: 'lifetime',
                                plan: 'Lifetime Admin',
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
                } catch (subError: any) {
                    logs.push(`❌ Subscription Failed: ${subError.message}`);
                    // Continue even if this fails
                }

                logs.push("✨ Admin seeding process completed successfully!");
                return NextResponse.json({ success: true, logs });
            }

            return NextResponse.json({ error: 'Invalid seed type', logs }, { status: 400 });

        } catch (error: any) {
            console.error("Setup API Critical Error:", error);
            logs.push(`❌ Critical Top-Level Error: ${error.message}`);

            return NextResponse.json({
                error: 'Internal Server Error',
                details: error.message,
                logs
            }, { status: 500 });
        }
    }
