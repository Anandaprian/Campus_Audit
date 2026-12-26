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

export async function GET(req: NextRequest) {
  try {
    ensureSeeded();
    const db = getDb();
    const campusIdParam = req.nextUrl.searchParams.get('campus_id');
    const mainCampus = campusIdParam
      ? db.prepare('SELECT * FROM campuses WHERE id = ?').get(Number(campusIdParam))
      : db.prepare('SELECT * FROM campuses ORDER BY id ASC LIMIT 1').get();

    if (!mainCampus) {
      return NextResponse.json({ error: 'Campus not found' }, { status: 404 });
    }
    const campusId = (mainCampus as { id: number }).id;
    const zones = db.prepare('SELECT * FROM zones WHERE campus_id = ? ORDER BY id ASC').all(campusId) as Zone[];
    const calendars = db
      .prepare('SELECT * FROM campus_calendar WHERE campus_id = ?')
      .all(campusId) as CampusCalendarEntry[];
    const calMap = new Map(calendars.map((c) => [c.period_month, c]));

    const enriched = zones.map((zone) => {
      const logs = db
        .prepare('SELECT * FROM utility_logs WHERE zone_id = ? ORDER BY period_month ASC')
        .all(zone.id) as UtilityLog[];
      const items = db
        .prepare('SELECT * FROM room_presets_and_appliances WHERE zone_id = ?')
        .all(zone.id) as RoomPresetOrAppliance[];

      const latest = logs[logs.length - 1] ?? null;
      const latestCal = latest ? calMap.get(latest.period_month) ?? null : null;
      const expectedSummary = computeExpectedZoneLoads(zone, items, latestCal ?? undefined);

      const elecAlert = runThreeWayAnomalyCheck(
        zone,
        logs,
        'ELECTRICITY',
        expectedSummary.categoryShares,
        latestCal
      );
      const waterAlert = runThreeWayAnomalyCheck(
        zone,
        logs,
        'WATER',
        expectedSummary.categoryShares,
        latestCal
      );
      const wasteAlert = runThreeWayAnomalyCheck(
        zone,
        logs,
        'WASTE',
        expectedSummary.categoryShares,
        latestCal
      );

      const scores = latest ? computeNormalizedScores(latest, zone) : null;

      return {
        ...zone,
        latestLog: latest,
        normalizedScores: scores,
        expectedSummary: {
          expected_elec_kwh: expectedSummary.expected_elec_kwh,
          expected_water_kl: expectedSummary.expected_water_kl,
          expected_waste_kg: expectedSummary.expected_waste_kg,
          source_tag: expectedSummary.source_tag,
          itemCount: items.length,
        },
        alerts: {
          ELECTRICITY: elecAlert,
          WATER: waterAlert,
          WASTE: wasteAlert,
        },
        logsCount: logs.length,
      };
    });

    return NextResponse.json({ campus: mainCampus, zones: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load zones' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    ensureSeeded();
    const db = getDb();
    const body = await req.json();
    const mainCampus = db.prepare('SELECT id FROM campuses ORDER BY id ASC LIMIT 1').get() as {
      id: number;
    };

    const {
      campus_id = mainCampus.id,
      block_name,
      zone_name,
      zone_type = 'CLASSROOM',
      area_sqm,
      default_occupancy,
      target_eui = 6.0,
      target_water_lpcd = 45,
      target_waste_kg = 0.3,
      benchmark_ref = 'BEE Academic Standard / IS 1172',
      elec_rate_inr = 8.5,
      water_rate_inr = 85.0,
    } = body;

    if (!block_name || !zone_name || !area_sqm || !default_occupancy) {
      return NextResponse.json(
        { error: 'block_name, zone_name, area_sqm, and default_occupancy are required' },
        { status: 400 }
      );
    }

    const res = db
      .prepare(`
        INSERT INTO zones (
          campus_id, block_name, zone_name, zone_type, area_sqm, default_occupancy,
          target_eui, target_water_lpcd, target_waste_kg, benchmark_ref, elec_rate_inr, water_rate_inr
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        campus_id,
        block_name,
        zone_name,
        zone_type,
        Number(area_sqm),
        Number(default_occupancy),
        Number(target_eui),
        Number(target_water_lpcd),
        Number(target_waste_kg),
        benchmark_ref,
        Number(elec_rate_inr),
        Number(water_rate_inr)
      );

    const created = db.prepare('SELECT * FROM zones WHERE id = ?').get(res.lastInsertRowid);
    return NextResponse.json({ zone: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create zone' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    ensureSeeded();
    const db = getDb();
    const idParam = req.nextUrl.searchParams.get('id');
    if (!idParam) {
      return NextResponse.json({ error: 'Query param id is required' }, { status: 400 });
    }
    const res = db.prepare('DELETE FROM zones WHERE id = ?').run(Number(idParam));
    if (res.changes === 0) {
      return NextResponse.json({ error: 'Zone not found' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id: Number(idParam) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete zone' },
      { status: 500 }
    );
  }
}
