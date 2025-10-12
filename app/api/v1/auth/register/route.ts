import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { companyName, contactEmail, contactName, password, packageId } = body;

    // Validate required fields
    if (!companyName || !contactEmail || !contactName || !password) {
      return NextResponse.json(
        { error: 'Missing required fields: companyName, contactEmail, contactName, password' },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: contactEmail }
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'User with this email already exists' },
        { status: 409 }
      );
    }

    // Validate package if provided
    let creditPackage = null;
    if (packageId) {
      creditPackage = await prisma.creditPackage.findUnique({
        where: { id: packageId, isActive: true }
      });
      
      if (!creditPackage) {
        return NextResponse.json(
          { error: 'Invalid package ID' },
          { status: 400 }
        );
      }
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user and API client in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create user
      const user = await tx.user.create({
        data: {
          email: contactEmail,
          name: contactName,
          password: hashedPassword,
          role: 'USER'
        }
      });

      // Create API client
      const apiClient = await tx.apiClient.create({
        data: {
          userId: user.id,
          companyName,
          contactEmail,
          packageId: packageId || null,
          creditBalance: creditPackage ? creditPackage.creditsIncluded : 0,
          monthlyQuota: creditPackage ? creditPackage.maxMonthlyQuota : 1000,
          quotaResetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
          status: 'PENDING_VERIFICATION'
        }
      });

      // Add initial credit transaction if package selected
      if (creditPackage) {
        await tx.apiCreditTransaction.create({
          data: {
            clientId: apiClient.id,
            type: 'PACKAGE_PURCHASE',
            amount: creditPackage.creditsIncluded,
            description: `Initial credits from ${creditPackage.name} package`,
            packageId: creditPackage.id,
            balanceBefore: 0,
            balanceAfter: creditPackage.creditsIncluded
          }
        });
      }

      return { user, apiClient };
    });

    return NextResponse.json({
      success: true,
      message: 'API client registered successfully',
      data: {
        userId: result.user.id,
        clientId: result.apiClient.id,
        companyName: result.apiClient.companyName,
        creditBalance: result.apiClient.creditBalance,
        status: result.apiClient.status
      }
    }, { status: 201 });

  } catch (error) {
    console.error('API client registration error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}