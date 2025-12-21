import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const planId = 'lifetime'; // From seed.ts
    const upgradePlan = await prisma.subscriptionPlan.findUnique({
      where: { id: planId }
    });

    if (!upgradePlan) {
      return NextResponse.json({ error: 'Lifetime plan not found' }, { status: 404 });
    }

    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) throw new Error('User not found');

    // SECURITY: Only allow existing admins to fix their subscription
    if (user.role !== 'ADMIN') {
      return NextResponse.json({
        error: 'Access Denied: This endpoint is only for admin users'
      }, { status: 403 });
    }

    const sub = await prisma.subscription.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        plan: upgradePlan.name,
        planId: upgradePlan.id,
        status: 'active',
        startDate: new Date(),
        endDate: new Date(2099, 11, 31),
        creditsAllowed: 999999,
        minutesAllowed: 999999
      },
      update: {
        plan: upgradePlan.name,
        planId: upgradePlan.id,
        status: 'active',
        creditsAllowed: 999999,
        minutesAllowed: 999999,
        endDate: new Date(2099, 11, 31)
      }
    });

    await prisma.user.update({
      where: { id: user.id },
      data: {
        credits: 999999,
        role: 'ADMIN' // Set user role to ADMIN for full access
      }
    });

    return NextResponse.json({
      success: true,
      user: user.email,
      plan: upgradePlan.name,
      message: "Account fixed and upgraded to Lifetime Admin permissions."
    });

  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
