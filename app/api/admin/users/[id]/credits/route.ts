import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { Role } from '@/lib/constants';

// POST: Add credits to a user
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();

    // Check if user is authenticated
    if (!session || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Check if user is admin
    if (session.user.role !== Role.ADMIN) {
      return NextResponse.json(
        { error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const userId = id;
    const body = await request.json();
    const { amount, description } = body;

    // Validate input
    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json(
        { error: 'Invalid credit amount' },
        { status: 400 }
      );
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { subscription: true }
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Create credit transaction
    const creditTransaction = await prisma.creditTransaction.create({
      data: {
        userId,
        type: 'PURCHASE', // Admin-added credits are treated as purchases
        amount, // Positive for addition
        description: description || `Admin added ${amount} credits`
      }
    });

    // If user has a subscription, update additional credits
    if (user.subscription) {
      await prisma.subscription.update({
        where: { id: user.subscription.id },
        data: {
          additionalCredits: {
            increment: amount
          }
        }
      });
    }

    // Get updated credit balance
    const creditTransactions = await prisma.creditTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });

    const totalCredits = creditTransactions.reduce((sum, tx) => sum + tx.amount, 0);

    return NextResponse.json({
      success: true,
      message: `Successfully added ${amount} credits to user`,
      creditTransaction,
      newBalance: totalCredits
    });

  } catch (error: any) {
    console.error('Error adding credits:', error);
    return NextResponse.json(
      { error: 'Failed to add credits', details: error.message },
      { status: 500 }
    );
  }
}
