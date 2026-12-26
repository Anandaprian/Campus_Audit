export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getAuthMode, getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import {
  analyzeCampusBillsAndSilentLosses,
  computeExpectedZoneLoads,
  computeMvSavings,
  round2,
  runThreeWayAnomalyCheck,
  safeDivide,
} from '@/lib/auditEngine';
import type {
  Campus,
  CampusBillAndFuel,
  CampusCalendarEntry,
  ConservationTask,
  RoomPresetOrAppliance,
  SensorNode,
  UtilityLog,
  Zone,
} from '@/lib/types';

export async function GET() {
  try {
    ensureSeeded();
    const db = getDb();

    const campus = db.prepare('SELECT * FROM campuses ORDER BY id ASC LIMIT 1').get() as Campus;
    const zones = db.prepare('SELECT * FROM zones WHERE campus_id = ? ORDER BY id ASC').all(campus.id) as Zone[];
    const bills = db
      .prepare('SELECT * FROM campus_bills_and_fuels WHERE campus_id = ? ORDER BY period_month ASC')
      .all(campus.id) as CampusBillAndFuel[];
    const calendars = db
      .prepare('SELECT * FROM campus_calendar WHERE campus_id = ? ORDER BY period_month ASC')
      .all(campus.id) as CampusCalendarEntry[];
    const calMap = new Map(calendars.map((c) => [c.period_month, c]));

    const billAnalysis = analyzeCampusBillsAndSilentLosses(campus, bills);

    // Aggregate monthly trends across all zones (Raw & Normalized)
    const allLogs = db
      .prepare(`
        SELECT ul.*, z.area_sqm
        FROM utility_logs ul
        JOIN zones z ON z.id = ul.zone_id
        WHERE z.campus_id = ?
        ORDER BY ul.period_month ASC
      `)
      .all(campus.id) as Array<UtilityLog & { area_sqm: number }>;

    const byMonth = new Map<
      string,
      {
        period_month: string;
        elec_kwh: number;
        expected_elec_kwh: number;
        water_kl: number;
        expected_water_kl: number;
        waste_kg: number;
        expected_waste_kg: number;
        totalArea: number;
        totalOccDays: number;
        totalOcc: number;
        sources: Set<string>;
      }
    >();

    for (const l of allLogs) {
      let bucket = byMonth.get(l.period_month);
      if (!bucket) {
        bucket = {
          period_month: l.period_month,
          elec_kwh: 0,
          expected_elec_kwh: 0,
          water_kl: 0,
          expected_water_kl: 0,
          waste_kg: 0,
          expected_waste_kg: 0,
          totalArea: 0,
          totalOccDays: 0,
          totalOcc: 0,
          sources: new Set(),
        };
        byMonth.set(l.period_month, bucket);
      }
      bucket.elec_kwh += l.elec_kwh;
      bucket.expected_elec_kwh += l.expected_elec_kwh;
      bucket.water_kl += l.water_kl;
      bucket.expected_water_kl += l.expected_water_kl;
      bucket.waste_kg += l.waste_wet_kg + l.waste_dry_kg;
      bucket.expected_waste_kg += l.expected_waste_kg;
      bucket.totalArea += l.area_sqm;
      bucket.totalOccDays += l.occupancy_snapshot * l.operating_days_snapshot;
      bucket.totalOcc += l.occupancy_snapshot;
      bucket.sources.add(l.data_source);
    }

    const monthlyTrend = Array.from(byMonth.values()).map((b) => {
      const cal = calMap.get(b.period_month);
      return {
        period_month: b.period_month,
        elec_kwh: Math.round(b.elec_kwh),
        expected_elec_kwh: Math.round(b.expected_elec_kwh),
        elec_eui: round2(safeDivide(b.elec_kwh, b.totalArea)) ?? 0,
        expected_elec_eui: round2(safeDivide(b.expected_elec_kwh, b.totalArea)) ?? 0,
        water_kl: Math.round(b.water_kl * 10) / 10,
        expected_water_kl: Math.round(b.expected_water_kl * 10) / 10,
        water_lpcd: round2(safeDivide(b.water_kl * 1000, b.totalOccDays)) ?? 0,
        expected_water_lpcd: round2(safeDivide(b.expected_water_kl * 1000, b.totalOccDays)) ?? 0,
        waste_kg: Math.round(b.waste_kg * 10) / 10,
        expected_waste_kg: Math.round(b.expected_waste_kg * 10) / 10,
        waste_per_person: round2(safeDivide(b.waste_kg, b.totalOcc)) ?? 0,
        expected_waste_per_person: round2(safeDivide(b.expected_waste_kg, b.totalOcc)) ?? 0,
        event_type: cal?.event_type ?? 'REGULAR',
        season_tag: cal?.season_tag ?? 'MONSOON',
        notes: cal?.notes ?? '',
        data_sources: Array.from(b.sources),
      };
    });

    // Active 3-way alerts across zones
    const activeAlerts: Array<{
      zone_id: number;
      zone_name: string;
      resource: string;
      status: string;
      confidence: string;
      primarySuspect: string;
      estimatedMonthlyWasteInr: number;
    }> = [];

    for (const z of zones) {
      const zLogs = allLogs.filter((l) => l.zone_id === z.id);
      const items = db
        .prepare('SELECT * FROM room_presets_and_appliances WHERE zone_id = ?')
        .all(z.id) as RoomPresetOrAppliance[];
      const latest = zLogs[zLogs.length - 1];
      const latestCal = latest ? calMap.get(latest.period_month) ?? null : null;
      const exp = computeExpectedZoneLoads(z, items, latestCal ?? undefined);

      for (const resType of ['ELECTRICITY', 'WATER', 'WASTE'] as const) {
        const chk = runThreeWayAnomalyCheck(z, zLogs, resType, exp.categoryShares, latestCal);
        if (chk.status === 'WASTE_SPIKE' || chk.status === 'UNDER_METER_OR_FAULT') {
          activeAlerts.push({
            zone_id: z.id,
            zone_name: z.zone_name,
            resource: resType,
            status: chk.status,
            confidence: chk.confidence,
            primarySuspect: chk.primarySuspect,
            estimatedMonthlyWasteInr: chk.estimatedMonthlyWasteInr,
          });
        }
      }
    }

    // Verified monthly savings from VERIFIED tasks
    const verifiedTasks = db
      .prepare(`SELECT * FROM conservation_tasks WHERE status = 'VERIFIED'`)
      .all() as ConservationTask[];
    let verifiedMonthlySavingsInr = 0;
    for (const t of verifiedTasks) {
      const z = zones.find((x) => x.id === t.zone_id);
      if (!z) continue;
      const zLogs = allLogs.filter((l) => l.zone_id === z.id);
      const mv = computeMvSavings(
        z,
        zLogs,
        t.resource_type,
        JSON.parse(t.baseline_months_json || '[]'),
        JSON.parse(t.post_months_json || '[]')
      );
      if (mv.modeledMonthlySavingsInr) {
        verifiedMonthlySavingsInr += mv.modeledMonthlySavingsInr;
      }
    }

    // Active mode banner (LIVE HARDWARE / HYBRID / DEMO SANDBOX)
    const nodes = db.prepare('SELECT * FROM sensor_nodes').all() as SensorNode[];
    const hasReal = nodes.some((n) => n.is_simulated === 0);
    const hasSim = nodes.some((n) => n.is_simulated === 1);
    const activeMode = hasReal && hasSim ? 'HYBRID' : hasReal ? 'LIVE HARDWARE' : 'DEMO SANDBOX';

    const simState = db.prepare('SELECT * FROM sim_state WHERE id = 1').get();

    return NextResponse.json({
      campus,
      activeMode,
      authMode: getAuthMode(),
      simState,
      kpis: {
        totalMonthlyUtilitySpendInr: billAnalysis.latestSpendInr,
        hiddenFinesDetectedInr: billAnalysis.latestPenaltyInr,
        activeAlertsCount: activeAlerts.length + billAnalysis.alerts.length,
        verifiedMonthlySavingsInr,
      },
      billAnalysis,
      activeAlerts,
      monthlyTrend,
      zones: zones.map((z) => ({
        id: z.id,
        block_name: z.block_name,
        zone_name: z.zone_name,
        zone_type: z.zone_type,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load campus overview' },
      { status: 500 }
    );
  }
}
