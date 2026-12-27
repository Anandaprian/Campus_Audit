export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getWorkspace, resetDemoWorkspace, resetRealWorkspace, saveWorkspace } from '@/lib/workspaceStore';
import type { CampusWorkspace } from '@/lib/catalog';

export async function GET(req: NextRequest) {
  const modeParam = req.nextUrl.searchParams.get('mode') === 'DEMO' ? 'DEMO' : 'REAL';
  const workspace = getWorkspace(modeParam);
  return NextResponse.json({ mode: modeParam, workspace });
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const mode = body.mode === 'DEMO' ? 'DEMO' : 'REAL';
    const workspace = body.workspace as CampusWorkspace;
    if (!workspace || !workspace.college) {
      return NextResponse.json({ error: 'Invalid workspace payload' }, { status: 400 });
    }
    const saved = saveWorkspace(mode, workspace);
    return NextResponse.json({ mode, workspace: saved });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.action === 'reset-demo') {
      const workspace = resetDemoWorkspace();
      return NextResponse.json({ mode: 'DEMO', workspace });
    }
    if (body.action === 'reset-real') {
      const workspace = resetRealWorkspace();
      return NextResponse.json({ mode: 'REAL', workspace });
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
