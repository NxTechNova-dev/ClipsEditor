import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Default secret
const SETUP_SECRET = process.env.SETUP_SECRET_KEY || 'editur-setup-2025';

export const dynamic = 'force-dynamic';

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
            return NextResponse.json({ error: 'Invalid key' }, { status: 401 });
        }

        if (type === 'test_connection') {
            logs.push("🔹 Testing DB Connection...");
            try {
                // 1. Basic SQL
                await prisma.$queryRaw`SELECT 1`;
                logs.push("✅ Raw SQL success");

                // 2. Check User Table
                const userCount = await prisma.user.count();
                logs.push(`✅ User table accessible (count: ${userCount})`);

                // 3. Check SubscriptionPlan Table (CRITICAL CHECK)
                if (!prisma.subscriptionPlan) {
                    logs.push("❌ prisma.subscriptionPlan is UNDEFINED!");
                    throw new Error("Prisma Client missing subscriptionPlan model");
                }
                const planCount = await prisma.subscriptionPlan.count();
                logs.push(`✅ SubscriptionPlan table accessible (count: ${planCount})`);

                return NextResponse.json({ success: true, logs });
            } catch (e: any) {
                logs.push(`❌ Connection Test Failed: ${e.message}`);
                console.error(e);
                return NextResponse.json({ error: 'Connection failed', logs, details: e.message }, { status: 500 });
            }
        }

        if (type === 'admin') {
            logs.push("🚀 Starting Admin Seeding Process...");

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
                logs.push(`⚠️ Bcrypt failed: ${bcryptError.message}. Using fallback hash (Password will NOT be 123456789).`);
                hashedPassword = '$2a$10$wIqX.u0.yQ.X.yQ.X.yQ.X.yQ.X.yQ.X.yQ.X.yQ.X.yQ.X.yQ';
            }

            // 1. Upsert Plan
            try {
                logs.push("🔹 Step 1: Upsert Plan...");
                if (!prisma.subscriptionPlan) throw new Error("prisma.subscriptionPlan missing");

                const lifetimePlan = await prisma.subscriptionPlan.upsert({
                    where: { id: 'lifetime' },
                    create: {
                        id: 'lifetime',
                        name: 'Lifetime Admin',
                        description: 'Unlimited access',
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
                        name: 'Lifetime Admin'
                    }
                });
                logs.push(`✅ Plan Success: ${lifetimePlan.id}`);
            } catch (e: any) {
                logs.push(`❌ Step 1 Failed: ${e.message}`);
                // We will TRY TO CONTINUE to see if other parts work
            }

            // 2. Admin User
            let adminUser;
            try {
                logs.push("🔹 Step 2: Admin User...");
                const adminEmail = 'admin@admin.com';

                if (!prisma.user) throw new Error("prisma.user missing");

                adminUser = await prisma.user.findUnique({ where: { email: adminEmail } });

                if (!adminUser) {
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
                    logs.push("✅ User Created");
                } else {
                    logs.push("ℹ️ User Exists");
                    // Only update if needed
                    if (adminUser.role !== 'ADMIN') {
                        await prisma.user.update({
                            where: { id: adminUser.id },
                            data: { role: 'ADMIN' }
                        });
                        logs.push(`✅ Fixed user role`);
                    }
                }
            } catch (e: any) {
                logs.push(`❌ Step 2 Failed: ${e.message}`);
            }

            // 3. Subscription
            try {
                if (adminUser) {
                    logs.push("🔹 Step 3: Subscription...");
                    if (!prisma.subscription) throw new Error("prisma.subscription missing");

                    const sub = await prisma.subscription.findUnique({ where: { userId: adminUser.id } });
                    if (!sub) {
                        await prisma.subscription.create({
                            data: {
                                userId: adminUser.id,
                                planId: 'lifetime',
                                plan: 'Lifetime Admin',
                                status: 'active',
                                startDate: new Date(),
                                stripePriceId: 'legacy_lifetime',
                                stripeCurrentPeriodEnd: new Date('2099-01-01')
                            }
                        });
                        logs.push("✅ Sub Created");
                    } else {
                        logs.push("ℹ️ Sub Exists");
                    }
                } else {
                    logs.push("⚠️ Skipping Step 3 (No User)");
                }
            } catch (e: any) {
                logs.push(`❌ Step 3 Failed: ${e.message}`);
            }

            return NextResponse.json({ success: true, logs });
        }

        return NextResponse.json({ error: 'Invalid type', logs }, { status: 400 });

    } catch (error: any) {
        console.error("Setup Critical:", error);
        logs.push(`❌ Critical Crash: ${error.message}`);
        return NextResponse.json({ error: 'Critical Error', logs, details: error.message }, { status: 500 });
    }
}
