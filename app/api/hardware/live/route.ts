export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import { generateVirtualLiveTicks } from '@/lib/simulator';
import type { LiveTick, SensorNode } from '@/lib/types';

export async function GET() {
  try {
    ensureSeeded();
    const db = getDb();

    const simState = db.prepare('SELECT * FROM sim_state WHERE id = 1').get() as {
      current_month: string;
      is_live_running: number;
    };

    // If live simulation is running, emit a fresh virtual tick on poll so 5s strip stays live
    if (simState?.is_live_running === 1) {
      generateVirtualLiveTicks();
    }

    const nodes = db
      .prepare(`
        SELECT sn.*, z.zone_name, z.block_name
        FROM sensor_nodes sn
        JOIN zones z ON z.id = sn.zone_id
        ORDER BY sn.id ASC
      `)
      .all() as Array<SensorNode & { zone_name: string; block_name: string }>;

    const nowMs = Date.now();
    const enrichedNodes = nodes.map((n) => {
      const pingMs = Date.parse(n.last_ping.endsWith('Z') ? n.last_ping : `${n.last_ping}Z`);
      const ageSeconds = Number.isFinite(pingMs) ? Math.max(0, Math.round((nowMs - pingMs) / 1000)) : 999;
      return {
        ...n,
        status: ageSeconds > 30 ? 'STALE / OFFLINE' : 'ONLINE',
        ageSeconds,
        badge: n.is_simulated ? 'SIMULATED METER DATA' : 'REAL SENSOR',
      };
    });

    const ticks = db
      .prepare('SELECT * FROM live_ticks ORDER BY id DESC LIMIT 50')
      .all() as LiveTick[];

    return NextResponse.json({
      simState,
      nodes: enrichedNodes,
      ticks: ticks.map((t) => ({
        ...t,
        extra: JSON.parse(t.extra_json || '{}'),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch live hardware ticks' },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const ticks = generateVirtualLiveTicks();
    return NextResponse.json({ generated: ticks.length, ticks });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to generate virtual tick' },
      { status: 500 }
    );
  }
}
