export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import { analyzeCampusBillsAndSilentLosses, computeMvSavings } from '@/lib/auditEngine';
import type { Campus, CampusBillAndFuel, ConservationTask, UtilityLog, Zone } from '@/lib/types';

export async function GET() {
  try {
    ensureSeeded();
    const db = getDb();
    const campus = db.prepare('SELECT * FROM campuses ORDER BY id ASC LIMIT 1').get() as Campus;
    const zones = db.prepare('SELECT * FROM zones WHERE campus_id = ?').all(campus.id) as Zone[];
    const bills = db
      .prepare('SELECT * FROM campus_bills_and_fuels WHERE campus_id = ? ORDER BY period_month ASC')
      .all(campus.id) as CampusBillAndFuel[];
    const billAnalysis = analyzeCampusBillsAndSilentLosses(campus, bills);

    const tasks = db
      .prepare(`
        SELECT ct.*, z.zone_name, z.block_name
        FROM conservation_tasks ct
        JOIN zones z ON z.id = ct.zone_id
        WHERE z.campus_id = ?
        ORDER BY ct.id ASC
      `)
      .all(campus.id) as Array<ConservationTask & { zone_name: string; block_name: string }>;

    const taskSummaries = tasks.map((t) => {
      const zone = zones.find((z) => z.id === t.zone_id)!;
      const logs = db
        .prepare('SELECT * FROM utility_logs WHERE zone_id = ? ORDER BY period_month ASC')
        .all(zone.id) as UtilityLog[];
      const mv = computeMvSavings(
        zone,
        logs,
        t.resource_type,
        JSON.parse(t.baseline_months_json || '[]'),
        JSON.parse(t.post_months_json || '[]')
      );
      return { ...t, mv };
    });

    const repairPhotos = db
      .prepare(
        `SELECT * FROM evidence_media WHERE campus_id = ? AND media_type IN ('BEFORE_PHOTO', 'AFTER_PHOTO', 'WHATSAPP_METER') ORDER BY captured_at DESC`
      )
      .all(campus.id);

    const ewasteSlips = db
      .prepare(
        `SELECT * FROM evidence_media WHERE campus_id = ? AND media_type = 'EWASTE_SLIP' ORDER BY captured_at DESC`
      )
      .all(campus.id);

    const totalEwasteKg = (
      db
        .prepare(
          `SELECT COALESCE(SUM(ul.waste_ewaste_kg), 0) as total
           FROM utility_logs ul JOIN zones z ON z.id = ul.zone_id
           WHERE z.campus_id = ?`
        )
        .get(campus.id) as { total: number }
    ).total;

    const totalSolarKwh = bills.reduce((s, b) => s + b.solar_kwh, 0);
    const totalEbKwh = bills.reduce((s, b) => s + b.eb_kwh, 0);
    const totalStpKl = bills.reduce((s, b) => s + b.stp_recycled_kl, 0);

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      campus,
      zones,
      bills,
      billAnalysis,
      taskSummaries,
      repairPhotos,
      ewasteSlips,
      totals: {
        totalSolarKwh: Math.round(totalSolarKwh),
        totalEbKwh: Math.round(totalEbKwh),
        solarSharePct:
          totalEbKwh + totalSolarKwh > 0
            ? Math.round((totalSolarKwh * 1000) / (totalEbKwh + totalSolarKwh)) / 10
            : 0,
        totalStpKl: Math.round(totalStpKl),
        totalEwasteKg: Math.round(totalEwasteKg * 10) / 10,
        verifiedTasksCount: taskSummaries.filter((t) => t.status === 'VERIFIED').length,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to assemble NAAC pack' },
      { status: 500 }
    );
  }
}
