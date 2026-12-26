export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import { computeMvSavings, computeNormalizedScores } from '@/lib/auditEngine';
import type { Campus, ConservationTask, UtilityLog, Zone } from '@/lib/types';

export async function GET(
  req: NextRequest,
  context: { params: { taskId: string } }
) {
  try {
    ensureSeeded();
    const db = getDb();
    const taskId = Number(context.params.taskId);
    const format = req.nextUrl.searchParams.get('format');

    const task = db.prepare('SELECT * FROM conservation_tasks WHERE id = ?').get(taskId) as
      | ConservationTask
      | undefined;

    if (!task) {
      return NextResponse.json({ error: 'Task report not found' }, { status: 404 });
    }

    const zone = db.prepare('SELECT * FROM zones WHERE id = ?').get(task.zone_id) as Zone;
    const campus = db.prepare('SELECT * FROM campuses WHERE id = ?').get(zone.campus_id) as Campus;
    const logs = db
      .prepare('SELECT * FROM utility_logs WHERE zone_id = ? ORDER BY period_month ASC')
      .all(zone.id) as UtilityLog[];

    if (format === 'csv') {
      const header = [
        'period_month',
        'zone_name',
        'elec_kwh',
        'water_kl',
        'waste_wet_kg',
        'waste_dry_kg',
        'waste_ewaste_kg',
        'occupancy_snapshot',
        'operating_days_snapshot',
        'expected_elec_kwh',
        'expected_water_kl',
        'expected_waste_kg',
        'tariff_elec_snapshot',
        'data_source',
        'is_edited',
      ].join(',');

      const rows = logs.map((l) =>
        [
          l.period_month,
          `"${zone.zone_name}"`,
          l.elec_kwh,
          l.water_kl,
          l.waste_wet_kg,
          l.waste_dry_kg,
          l.waste_ewaste_kg,
          l.occupancy_snapshot,
          l.operating_days_snapshot,
          l.expected_elec_kwh,
          l.expected_water_kl,
          l.expected_waste_kg,
          l.tariff_elec_snapshot,
          `"${l.data_source}"`,
          l.is_edited,
        ].join(',')
      );

      return new NextResponse([header, ...rows].join('\n'), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="audit_task_${taskId}_${zone.zone_name.replace(/\s+/g, '_')}.csv"`,
        },
      });
    }

    const baseMonths: string[] = JSON.parse(task.baseline_months_json || '[]');
    const postMonths: string[] = JSON.parse(task.post_months_json || '[]');
    const mv = computeMvSavings(zone, logs, task.resource_type, baseMonths, postMonths);

    const media = db
      .prepare('SELECT * FROM evidence_media WHERE task_id = ? ORDER BY captured_at ASC')
      .all(task.id);

    const dataSourcesUsed = Array.from(new Set(logs.map((l) => l.data_source)));

    return NextResponse.json({
      campus,
      zone,
      task,
      mv,
      logs: logs.map((l) => ({ ...l, scores: computeNormalizedScores(l, zone) })),
      media,
      dataSourcesUsed,
      watermark:
        task.status === 'VERIFIED'
          ? `VERIFIED — Rev ${task.revision_num}`
          : 'DRAFT — Pending Verification',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to build task report' },
      { status: 500 }
    );
  }
}
