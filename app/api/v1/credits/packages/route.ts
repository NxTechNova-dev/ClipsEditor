import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    // Get all active credit packages
    const packages = await prisma.creditPackage.findMany({
      where: {
        isActive: true
      },
      orderBy: {
        priority: 'asc'
      }
    });

    // Transform packages for public consumption
    const publicPackages = packages.map(pkg => ({
      id: pkg.id,
      name: pkg.name,
      description: pkg.description,
      creditsIncluded: pkg.creditsIncluded,
      monthlyPrice: pkg.monthlyPrice,
      yearlyPrice: pkg.yearlyPrice,
      maxMonthlyQuota: pkg.maxMonthlyQuota,
      features: pkg.features,
      isCustom: pkg.isCustom,
      // Calculate value metrics
      pricePerCredit: pkg.creditsIncluded > 0 ? (pkg.monthlyPrice / pkg.creditsIncluded).toFixed(4) : 0,
      yearlyDiscount: pkg.yearlyPrice < (pkg.monthlyPrice * 12) 
        ? Math.round((1 - (pkg.yearlyPrice / (pkg.monthlyPrice * 12))) * 100)
        : 0
    }));

    // Add popular and recommended flags
    const enhancedPackages = publicPackages.map((pkg, index) => ({
      ...pkg,
      isPopular: pkg.name.toLowerCase().includes('professional'), // Mark professional as popular
      isRecommended: pkg.name.toLowerCase().includes('enterprise'), // Mark enterprise as recommended
      position: index + 1
    }));

    return NextResponse.json({
      success: true,
      data: {
        packages: enhancedPackages,
        total: enhancedPackages.length,
        currency: 'USD',
        billingInfo: {
          monthlyBilling: 'Billed monthly, cancel anytime',
          yearlyBilling: 'Billed annually with discount',
          paymentMethods: ['Card', 'ACH', 'Wire Transfer (Enterprise)'],
          creditRollover: 'Unused credits roll over for up to 3 months',
          supportIncluded: 'Email support included with all plans'
        }
      }
    });

  } catch (error) {
    console.error('Credit packages fetch error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}