import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getStorageDetails } from '@/lib/storage-utils';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const storageData = await getStorageDetails(session.user.id);

    return NextResponse.json(storageData);
  } catch (error) {
    console.error('Error fetching storage data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch storage data' },
      { status: 500 }
    );
  }
}
