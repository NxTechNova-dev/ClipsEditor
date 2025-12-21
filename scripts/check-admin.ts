import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkAdminStatus() {
    console.log('\n=== ADMIN STATUS CHECK ===\n');

    // Find admin user
    const admin = await prisma.user.findFirst({
        where: { email: { contains: 'admin' } },
        select: { id: true, email: true, role: true, credits: true }
    });

    if (!admin) {
        console.log('❌ No admin user found!');
        return;
    }

    console.log('✅ Admin User:', admin);

    // Check subscription
    const subscription = await prisma.subscription.findFirst({
        where: { userId: admin.id },
        include: {
            subscriptionPlan: {
                include: {
                    planFeatures: {
                        include: { feature: true }
                    }
                }
            }
        }
    });

    if (!subscription) {
        console.log('❌ Admin has NO subscription!');
    } else {
        console.log('\n✅ Subscription Found:');
        console.log('  Plan ID:', subscription.planId);
        console.log('  Plan Name:', subscription.plan);
        console.log('  Status:', subscription.status);
        console.log('  Features count:', subscription.subscriptionPlan?.planFeatures.length || 0);

        const framingFeatures = subscription.subscriptionPlan?.planFeatures.filter(
            pf => pf.feature.key.includes('framing')
        );

        console.log('\n🎯 Framing Features in Plan:');
        framingFeatures?.forEach(pf => {
            console.log(`  - ${pf.feature.key}: ${pf.enabled ? '✅ enabled' : '❌ disabled'}`);
        });
    }

    // Check ALL features in database
    const allFeatures = await prisma.feature.findMany({
        where: {
            key: { contains: 'framing' }
        }
    });

    console.log('\n📊 Framing Features in Database:');
    allFeatures.forEach(f => {
        console.log(`  - ${f.key} (exists in DB)`);
    });

    await prisma.$disconnect();
}

checkAdminStatus().catch(console.error);
