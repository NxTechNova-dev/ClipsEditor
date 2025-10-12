import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authenticateApiKey } from '@/lib/api-auth';

export async function GET(request: NextRequest) {
  try {
    // Authenticate the request
    const authResult = await authenticateApiKey(request);
    if (!authResult.success) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { client } = authResult;

    // Get credit balance and related information
    const clientData = await prisma.apiClient.findUnique({
      where: { id: client.id },
      include: {
        package: true
      }
    });

    if (!clientData) {
      return NextResponse.json(
        { error: 'Client not found' },
        { status: 404 }
      );
    }

    // Calculate usage for current month
    const currentMonthStart = new Date();
    currentMonthStart.setDate(1);
    currentMonthStart.setHours(0, 0, 0, 0);

    const monthlyUsage = await prisma.apiUsage.aggregate({
      where: {
        clientId: client.id,
        timestamp: {
          gte: currentMonthStart
        }
      },
      _sum: {
        creditsConsumed: true
      },
      _count: {
        id: true
      }
    });

    // Get quota reset information
    const daysUntilReset = clientData.quotaResetDate 
      ? Math.ceil((clientData.quotaResetDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      : null;

    return NextResponse.json({
      success: true,
      data: {
        creditBalance: clientData.creditBalance,
        monthlyQuota: clientData.monthlyQuota,
        quotaUsed: monthlyUsage._count.id || 0,
        quotaRemaining: Math.max(0, clientData.monthlyQuota - (monthlyUsage._count.id || 0)),
        creditsUsedThisMonth: monthlyUsage._sum.creditsConsumed || 0,
        quotaResetDate: clientData.quotaResetDate,
        daysUntilReset,
        package: clientData.package ? {
          id: clientData.package.id,
          name: clientData.package.name,
          creditsIncluded: clientData.package.creditsIncluded,
          monthlyPrice: clientData.package.monthlyPrice
        } : null,
        status: clientData.status,
        lastActivityAt: clientData.lastActivityAt
      }
    });

  } catch (error) {
    console.error('Credit balance fetch error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}