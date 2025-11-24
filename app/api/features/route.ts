import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { syncFeaturesToDb } from '@/lib/features/sync';

export async function GET() {
  try {
    await syncFeaturesToDb(prisma);
    const features = await prisma.feature.findMany({
      orderBy: { key: 'asc' },
    });

    return NextResponse.json({ features });
  } catch (error: any) {
    console.error('Error fetching features:', error);
    return NextResponse.json(
      { error: 'Failed to fetch features', details: error.message },
      { status: 500 }
    );
  }
}
