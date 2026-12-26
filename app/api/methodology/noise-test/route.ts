export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { runNoiseTest } from '@/lib/auditEngine';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const months = Math.min(1000, Math.max(10, Number(body.months ?? 100)));
    const result = runNoiseTest(months, 0.04, 15);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Noise test failed' },
      { status: 500 }
    );
  }
}
