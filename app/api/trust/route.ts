export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import { round2, safeDivide } from '@/lib/auditEngine';
import type { Campus, CampusBillAndFuel, Zone } from '@/lib/types';

export async function GET() {
  try {
    ensureSeeded();
    const db = getDb();
    const campuses = db.prepare('SELECT * FROM campuses ORDER BY id ASC').all() as Campus[];

    const comparisons = campuses.map((c) => {
      const zones = db.prepare('SELECT * FROM zones WHERE campus_id = ?').all(c.id) as Zone[];
      const totalArea = zones.reduce((s, z) => s + z.area_sqm, 0);

      const latestBill = db
        .prepare(
          'SELECT * FROM campus_bills_and_fuels WHERE campus_id = ? ORDER BY period_month DESC LIMIT 1'
        )
        .get(c.id) as CampusBillAndFuel | undefined;

      const latestZoneElec = (
        db
          .prepare(`
            SELECT COALESCE(SUM(ul.elec_kwh), 0) as total
            FROM utility_logs ul
            JOIN zones z ON z.id = ul.zone_id
            WHERE z.campus_id = ?
              AND ul.period_month = (
                SELECT MAX(u2.period_month) FROM utility_logs u2
                JOIN zones z2 ON z2.id = u2.zone_id WHERE z2.campus_id = ?
              )
          `)
          .get(c.id, c.id) as { total: number }
      ).total;

      const verifiedTasksCount = (
        db
          .prepare(`
            SELECT COUNT(*) as cnt FROM conservation_tasks ct
            JOIN zones z ON z.id = ct.zone_id
            WHERE z.campus_id = ? AND ct.status = 'VERIFIED'
          `)
          .get(c.id) as { cnt: number }
      ).cnt;

      const mediaCount = (
        db
          .prepare('SELECT COUNT(*) as cnt FROM evidence_media WHERE campus_id = ?')
          .get(c.id) as { cnt: number }
      ).cnt;

      const eui = round2(safeDivide(latestZoneElec, totalArea));
      const dgSpendPerHour = latestBill
        ? round2(safeDivide(latestBill.dg_cost_inr, latestBill.dg_hours))
        : null;
      const pfPenaltyInr = latestBill?.eb_penalty_inr ?? 0;
      const solarSharePct = latestBill
        ? round2(safeDivide(latestBill.solar_kwh * 100, latestBill.eb_kwh + latestBill.solar_kwh))
        : 0;

      // NAAC Criterion 7 Readiness Score (out of 100)
      let naacScore = 40; // Base for having metered logs + scanned bills
      if (latestBill && latestBill.solar_kwh > 0) naacScore += 15;
      if (latestBill && latestBill.stp_recycled_kl > 0) naacScore += 15;
      if (verifiedTasksCount > 0) naacScore += 15;
      if (mediaCount > 0) naacScore += 15;

      return {
        campus_id: c.id,
        trust_name: c.trust_name,
        campus_name: c.campus_name,
        city: c.city,
        sanctioned_load_kva: c.sanctioned_load_kva,
        zone_count: zones.length,
        avg_eui: eui,
        dg_spend_per_hour_inr: dgSpendPerHour,
        power_factor: latestBill?.eb_power_factor ?? null,
        ht_penalty_inr: Math.round(pfPenaltyInr),
        solar_share_pct: solarSharePct ?? 0,
        verified_tasks: verifiedTasksCount,
        naac_readiness_pct: Math.min(100, naacScore),
        data_source: latestBill?.data_source ?? 'SYNTHETIC BASELINE',
      };
    });

    return NextResponse.json({
      trust_name: campuses[0]?.trust_name ?? 'Educational Trust',
      campuses: comparisons,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load trust dashboard' },
      { status: 500 }
    );
  }
}
