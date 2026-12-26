import { NextResponse } from 'next/server';
import {
  appendLogs,
  deleteZone,
  getActiveMode,
  getDataset,
  resetDemoDataset,
  setActiveMode,
  upsertBill,
  upsertTask,
  upsertZone,
} from '@/lib/workspaceStore';
import type {
  CampusBill,
  ConservationTask,
  UtilityLog,
  WorkspaceMode,
  Zone,
} from '@/lib/catalog';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const activeMode = getActiveMode();
    const data = getDataset(activeMode);
    return NextResponse.json({ activeMode, data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load workspace' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = body?.action as string | undefined;
    const currentMode = getActiveMode();

    switch (action) {
      case 'switchMode': {
        const mode: WorkspaceMode = body.mode === 'real' ? 'real' : 'demo';
        const data = setActiveMode(mode);
        return NextResponse.json({ activeMode: mode, data });
      }
      case 'resetDemo': {
        const data = resetDemoDataset();
        return NextResponse.json({ activeMode: currentMode, data: currentMode === 'demo' ? data : getDataset(currentMode) });
      }
      case 'upsertZone': {
        const data = upsertZone(currentMode, body.zone as Zone);
        return NextResponse.json({ activeMode: currentMode, data });
      }
      case 'deleteZone': {
        const data = deleteZone(currentMode, String(body.zoneId));
        return NextResponse.json({ activeMode: currentMode, data });
      }
      case 'upsertBill': {
        const data = upsertBill(currentMode, body.bill as CampusBill);
        return NextResponse.json({ activeMode: currentMode, data });
      }
      case 'upsertTask': {
        const data = upsertTask(currentMode, body.task as ConservationTask);
        return NextResponse.json({ activeMode: currentMode, data });
      }
      case 'appendLogs': {
        const data = appendLogs(currentMode, (body.logs ?? []) as UtilityLog[]);
        return NextResponse.json({ activeMode: currentMode, data });
      }
      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Workspace request failed' },
      { status: 500 }
    );
  }
}
