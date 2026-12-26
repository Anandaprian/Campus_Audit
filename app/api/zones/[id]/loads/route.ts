export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import {
  computeExpectedZoneLoads,
  computeNormalizedScores,
  runThreeWayAnomalyCheck,
} from '@/lib/auditEngine';
import type {
  CampusCalendarEntry,
  RoomPresetOrAppliance,
  UtilityLog,
  Zone,
} from '@/lib/types';

const ROOM_PRESETS: Record<
  string,
  {
    name: string;
    category: 'Lighting' | 'IT' | 'HVAC';
    wattage_w: number;
    duty_cycle: number;
    standby_watts: number;
    quantity: number;
    hours_per_day: number;
  }
> = {
  CLASSROOM_60: {
    name: '60-Seat Classroom Preset (6 LEDs + 4 Fans)',
    category: 'Lighting',
    wattage_w: 440,
    duty_cycle: 1.0,
    standby_watts: 0,
    quantity: 1,
    hours_per_day: 7,
  },
  COMPUTER_LAB_30: {
    name: '30-PC Computer Lab Preset (Lights, Fans & Switch)',
    category: 'Lighting',
    wattage_w: 480,
    duty_cycle: 1.0,
    standby_watts: 15,
    quantity: 1,
    hours_per_day: 8,
  },
  HOSTEL_ROOM: {
    name: 'Hostel Room Preset (1 LED Tube + 1 Ceiling Fan)',
    category: 'Lighting',
    wattage_w: 95,
    duty_cycle: 1.0,
    standby_watts: 0,
    quantity: 1,
    hours_per_day: 10,
  },
};

export async function GET(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    ensureSeeded();
    const db = getDb();
    const zoneId = Number(context.params.id);
    const zone = db.prepare('SELECT * FROM zones WHERE id = ?').get(zoneId) as Zone | undefined;
    if (!zone) {
      return NextResponse.json({ error: 'Zone not found' }, { status: 404 });
    }

    const items = db
      .prepare('SELECT * FROM room_presets_and_appliances WHERE zone_id = ? ORDER BY is_preset DESC, id ASC')
      .all(zoneId) as RoomPresetOrAppliance[];

    const logs = db
      .prepare('SELECT * FROM utility_logs WHERE zone_id = ? ORDER BY period_month ASC')
      .all(zoneId) as UtilityLog[];

    const latest = logs[logs.length - 1] ?? null;
    const latestCal = latest
      ? (db
          .prepare('SELECT * FROM campus_calendar WHERE campus_id = ? AND period_month = ?')
          .get(zone.campus_id, latest.period_month) as CampusCalendarEntry | undefined)
      : undefined;

    const breakdown = computeExpectedZoneLoads(zone, items, latestCal);
    const elecAlert = runThreeWayAnomalyCheck(
      zone,
      logs,
      'ELECTRICITY',
      breakdown.categoryShares,
      latestCal ?? null
    );
    const waterAlert = runThreeWayAnomalyCheck(
      zone,
      logs,
      'WATER',
      breakdown.categoryShares,
      latestCal ?? null
    );
    const wasteAlert = runThreeWayAnomalyCheck(
      zone,
      logs,
      'WASTE',
      breakdown.categoryShares,
      latestCal ?? null
    );

    const ewasteSlips = db
      .prepare(
        `SELECT * FROM evidence_media WHERE zone_id = ? AND media_type = 'EWASTE_SLIP' ORDER BY captured_at DESC`
      )
      .all(zoneId);

    const waterTicks = db
      .prepare(
        `SELECT lt.* FROM live_ticks lt
         JOIN sensor_nodes sn ON sn.node_id = lt.node_id
         WHERE sn.zone_id = ? AND sn.resource_type = 'WATER'
         ORDER BY lt.id DESC LIMIT 12`
      )
      .all(zoneId);

    return NextResponse.json({
      zone,
      rawItems: items,
      breakdown,
      latestLog: latest,
      normalizedScores: latest ? computeNormalizedScores(latest, zone) : null,
      logs,
      alerts: {
        ELECTRICITY: elecAlert,
        WATER: waterAlert,
        WASTE: wasteAlert,
      },
      ewasteSlips,
      waterTicks,
      availablePresets: Object.keys(ROOM_PRESETS),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load zone details' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    ensureSeeded();
    const db = getDb();
    const zoneId = Number(context.params.id);
    const zone = db.prepare('SELECT * FROM zones WHERE id = ?').get(zoneId) as Zone | undefined;
    if (!zone) {
      return NextResponse.json({ error: 'Zone not found' }, { status: 404 });
    }

    const body = await req.json();

    // Option A: Batch E-Waste Handover Slip
    if (body.action === 'ewaste_handover') {
      const kg = Number(body.ewaste_kg ?? 0);
      const periodMonth = String(body.period_month || '2026-12');
      const recyclerNote = String(body.recycler_note || 'Authorized Recycler Batch Handover');
      if (kg <= 0) {
        return NextResponse.json({ error: 'ewaste_kg must be positive' }, { status: 400 });
      }
      db.prepare(
        `UPDATE utility_logs SET waste_ewaste_kg = waste_ewaste_kg + ?, updated_at = datetime('now')
         WHERE zone_id = ? AND period_month = ?`
      ).run(kg, zoneId, periodMonth);

      db.prepare(`
        INSERT INTO evidence_media (
          task_id, campus_id, zone_id, media_type, file_path, caption, source_channel
        ) VALUES (NULL, ?, ?, 'EWASTE_SLIP', ?, ?, 'PORTAL_UPLOAD')
      `).run(
        zone.campus_id,
        zoneId,
        body.slip_filename || `/evidence/ewaste_${periodMonth}.pdf`,
        `${kg} kg — ${recyclerNote}`
      );

      return NextResponse.json({ logged: true, kg, periodMonth }, { status: 201 });
    }

    // Option B: One-Click Room Preset
    if (body.preset_key && ROOM_PRESETS[body.preset_key]) {
      const preset = ROOM_PRESETS[body.preset_key];
      const roomCount = Math.max(1, Number(body.room_count ?? 1));
      const res = db
        .prepare(`
          INSERT INTO room_presets_and_appliances (
            zone_id, is_preset, room_count, name, category, wattage_w, duty_cycle, standby_watts, quantity, hours_per_day
          ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          zoneId,
          roomCount,
          preset.name,
          preset.category,
          preset.wattage_w,
          preset.duty_cycle,
          preset.standby_watts,
          preset.quantity,
          preset.hours_per_day
        );
      return NextResponse.json({ id: res.lastInsertRowid, presetApplied: body.preset_key }, { status: 201 });
    }

    // Option C: Heavy Appliance Item
    const {
      name,
      category = 'HVAC',
      wattage_w,
      duty_cycle = 1.0,
      standby_watts = 0,
      quantity = 1,
      hours_per_day = 8,
    } = body;

    if (!name || !wattage_w) {
      return NextResponse.json({ error: 'name and wattage_w are required' }, { status: 400 });
    }

    const res = db
      .prepare(`
        INSERT INTO room_presets_and_appliances (
          zone_id, is_preset, room_count, name, category, wattage_w, duty_cycle, standby_watts, quantity, hours_per_day
        ) VALUES (?, 0, 1, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        zoneId,
        name,
        category,
        Number(wattage_w),
        Number(duty_cycle),
        Number(standby_watts),
        Number(quantity),
        Number(hours_per_day)
      );

    return NextResponse.json({ id: res.lastInsertRowid }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save load item' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    ensureSeeded();
    const db = getDb();
    const itemId = req.nextUrl.searchParams.get('item_id');
    if (!itemId) {
      return NextResponse.json({ error: 'item_id query param required' }, { status: 400 });
    }
    const res = db
      .prepare('DELETE FROM room_presets_and_appliances WHERE id = ? AND zone_id = ?')
      .run(Number(itemId), Number(context.params.id));
    return NextResponse.json({ deleted: res.changes > 0 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete load item' },
      { status: 500 }
    );
  }
}
