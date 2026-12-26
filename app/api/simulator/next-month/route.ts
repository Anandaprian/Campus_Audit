export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { closeAndSimulateNextMonth } from '@/lib/simulator';

export async function POST() {
  try {
    const result = closeAndSimulateNextMonth();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to simulate next month' },
      { status: 500 }
    );
  }
}
