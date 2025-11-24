import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getFeatureAccessForUser } from '@/lib/features/service';

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const features = await getFeatureAccessForUser(session.user.id);

    return NextResponse.json({ features });
  } catch (error: any) {
    console.error('Error fetching user features:', error);
    return NextResponse.json(
      { error: 'Failed to fetch user features', details: error.message },
      { status: 500 }
    );
  }
}
