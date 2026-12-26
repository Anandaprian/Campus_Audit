export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { clearAllActiveFaults, resetDemoSandbox, setNodeFault } from '@/lib/simulator';
import type { FaultMode } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.action === 'clear_all') {
      const cleared = clearAllActiveFaults();
      return NextResponse.json({
        action: 'clear_all',
        clearedNodes: cleared,
        message: 'Cleared active faults for future months (audit history preserved).',
      });
    }

    if (body.action === 'reset_sandbox') {
      const res = resetDemoSandbox();
      return NextResponse.json({ action: 'reset_sandbox', ...res });
    }

    const { node_id, fault_mode } = body as { node_id?: string; fault_mode?: FaultMode };
    if (!node_id || !fault_mode) {
      return NextResponse.json(
        { error: 'Provide action ("clear_all" | "reset_sandbox") or node_id + fault_mode' },
        { status: 400 }
      );
    }

    const updated = setNodeFault(node_id, fault_mode);
    return NextResponse.json({ node: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update fault state' },
      { status: 400 }
    );
  }
}
