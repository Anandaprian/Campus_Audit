export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import { checkMidnightTankLeak, trimLiveTicks } from '@/lib/simulator';

export async function POST(req: NextRequest) {
  try {
    ensureSeeded();
    const db = getDb();
    const packet = await req.json();

    const {
      node_id,
      zone_id,
      resource_type,
      sensor_type = 'HW_CT_CLAMP',
      timestamp = new Date().toISOString(),
      is_simulated = false,
      battery_pct = 95,
      grid_online = true,
    } = packet;

    if (!node_id || !zone_id || !resource_type) {
      return NextResponse.json(
        { error: 'node_id, zone_id, and resource_type are required' },
        { status: 400 }
      );
    }

    // Upsert sensor node
    db.prepare(`
      INSERT INTO sensor_nodes (
        node_id, zone_id, resource_type, sensor_type, is_simulated, fault_mode, battery_pct, grid_online, last_ping
      ) VALUES (?, ?, ?, ?, ?, 'NONE', ?, ?, ?)
      ON CONFLICT(node_id) DO UPDATE SET
        zone_id = excluded.zone_id,
        sensor_type = excluded.sensor_type,
        is_simulated = excluded.is_simulated,
        battery_pct = excluded.battery_pct,
        grid_online = excluded.grid_online,
        last_ping = excluded.last_ping
    `).run(
      node_id,
      Number(zone_id),
      resource_type,
      sensor_type,
      is_simulated ? 1 : 0,
      Number(battery_pct),
      grid_online ? 1 : 0,
      timestamp
    );

    let instantValue = 0;
    let unit = '';
    if (resource_type === 'ELECTRICITY') {
      instantValue = Number(packet.power_kw ?? packet.elec_kwh ?? 0);
      unit = 'kW';
    } else if (resource_type === 'WATER') {
      instantValue = Number(packet.tank_level_pct ?? packet.water_kl ?? 0);
      unit = packet.tank_level_pct !== undefined ? '% tank' : 'kL';
    } else {
      instantValue = Number(packet.waste_wet_kg ?? 0) + Number(packet.waste_dry_kg ?? 0);
      unit = 'kg';
    }

    db.prepare(`
      INSERT INTO live_ticks (node_id, timestamp, instant_value, unit, extra_json)
      VALUES (?, ?, ?, ?, ?)
    `).run(node_id, timestamp, instantValue, unit, JSON.stringify(packet));

    trimLiveTicks();

    let midnightLeakAlert: { leakDetected: boolean; dropPct: number } = {
      leakDetected: false,
      dropPct: 0,
    };

    if (resource_type === 'WATER' && packet.tank_level_pct !== undefined) {
      midnightLeakAlert = checkMidnightTankLeak(
        node_id,
        timestamp,
        Number(packet.tank_level_pct),
        Boolean(packet.pump_running)
      );
    }

    return NextResponse.json({
      ingested: true,
      node_id,
      badge: is_simulated ? 'SIMULATED METER DATA' : 'REAL SENSOR',
      midnightLeakAlert,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Hardware packet ingest failed' },
      { status: 400 }
    );
  }
}
