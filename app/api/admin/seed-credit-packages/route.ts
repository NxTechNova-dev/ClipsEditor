import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';

export async function POST(request: NextRequest) {
  try {
    // Check if user is admin
    const session = await auth();
    if (!session || !session.user || session.user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Unauthorized access' },
        { status: 403 }
      );
    }

    // Check if packages already exist
    const existingPackages = await prisma.creditPackage.count();
    if (existingPackages > 0) {
      return NextResponse.json(
        { error: 'Credit packages already exist' },
        { status: 409 }
      );
    }

    // Create default credit packages
    const packages = await prisma.$transaction(async (tx) => {
      const createdPackages = [];

      // Starter Package
      const starter = await tx.creditPackage.create({
        data: {
          name: 'Starter',
          description: 'Perfect for small projects and testing our API',
          creditsIncluded: 1000,
          monthlyPrice: 29.00,
          yearlyPrice: 290.00, // 2 months free
          maxMonthlyQuota: 5000,
          features: [
            '1,000 credits per month',
            'Up to 5,000 API requests',
            'Email support',
            'Basic analytics',
            'Standard processing speed'
          ],
          priority: 1,
          isActive: true,
          isCustom: false
        }
      });
      createdPackages.push(starter);

      // Professional Package
      const professional = await tx.creditPackage.create({
        data: {
          name: 'Professional',
          description: 'Ideal for growing businesses and regular usage',
          creditsIncluded: 5000,
          monthlyPrice: 99.00,
          yearlyPrice: 990.00, // 2 months free
          maxMonthlyQuota: 25000,
          features: [
            '5,000 credits per month',
            'Up to 25,000 API requests',
            'Priority email support',
            'Advanced analytics',
            'Faster processing speed',
            'Webhook notifications',
            'API key management'
          ],
          priority: 2,
          isActive: true,
          isCustom: false
        }
      });
      createdPackages.push(professional);

      // Enterprise Package
      const enterprise = await tx.creditPackage.create({
        data: {
          name: 'Enterprise',
          description: 'For high-volume usage and mission-critical applications',
          creditsIncluded: 20000,
          monthlyPrice: 299.00,
          yearlyPrice: 2990.00, // 2 months free
          maxMonthlyQuota: 100000,
          features: [
            '20,000 credits per month',
            'Up to 100,000 API requests',
            'Dedicated support channel',
            'Real-time analytics',
            'Fastest processing speed',
            'Custom webhooks',
            'Multiple API keys',
            'SLA guarantee (99.9% uptime)',
            'Priority processing queue'
          ],
          priority: 3,
          isActive: true,
          isCustom: false
        }
      });
      createdPackages.push(enterprise);

      // Custom Package Template
      const custom = await tx.creditPackage.create({
        data: {
          name: 'Custom',
          description: 'Tailored solutions for enterprise needs with custom pricing',
          creditsIncluded: 50000,
          monthlyPrice: 0.00, // Custom pricing
          yearlyPrice: 0.00, // Custom pricing
          maxMonthlyQuota: 500000,
          features: [
            'Custom credit allocation',
            'Unlimited API requests',
            '24/7 dedicated support',
            'Custom analytics dashboard',
            'White-label options',
            'Custom integrations',
            'On-premise deployment options',
            'Custom SLA agreements',
            'Volume discounts available'
          ],
          priority: 4,
          isActive: true,
          isCustom: true
        }
      });
      createdPackages.push(custom);

      return createdPackages;
    });

    return NextResponse.json({
      success: true,
      message: 'Credit packages created successfully',
      data: {
        packagesCreated: packages.length,
        packages: packages.map(pkg => ({
          id: pkg.id,
          name: pkg.name,
          creditsIncluded: pkg.creditsIncluded,
          monthlyPrice: pkg.monthlyPrice,
          isActive: pkg.isActive
        }))
      }
    }, { status: 201 });

  } catch (error) {
    console.error('Credit packages seeding error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}