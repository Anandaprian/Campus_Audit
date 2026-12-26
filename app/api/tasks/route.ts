export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import { computeMvSavings } from '@/lib/auditEngine';
import type { ConservationTask, UtilityLog, Zone } from '@/lib/types';

export async function GET() {
  try {
    ensureSeeded();
    const db = getDb();
    const tasks = db
      .prepare(`
        SELECT ct.*, z.zone_name, z.block_name, z.zone_type
        FROM conservation_tasks ct
        JOIN zones z ON z.id = ct.zone_id
        ORDER BY ct.id DESC
      `)
      .all() as Array<ConservationTask & { zone_name: string; block_name: string; zone_type: string }>;

    const enriched = tasks.map((t) => {
      const zone = db.prepare('SELECT * FROM zones WHERE id = ?').get(t.zone_id) as Zone;
      const logs = db
        .prepare('SELECT * FROM utility_logs WHERE zone_id = ? ORDER BY period_month ASC')
        .all(t.zone_id) as UtilityLog[];
      const media = db
        .prepare('SELECT * FROM evidence_media WHERE task_id = ? ORDER BY captured_at ASC')
        .all(t.id);

      const baseMonths: string[] = JSON.parse(t.baseline_months_json || '[]');
      const postMonths: string[] = JSON.parse(t.post_months_json || '[]');
      const mv = computeMvSavings(zone, logs, t.resource_type, baseMonths, postMonths);

      return {
        ...t,
        baseline_months: baseMonths,
        post_months: postMonths,
        availableMonths: logs.map((l) => l.period_month),
        media,
        mv,
      };
    });

    return NextResponse.json({ tasks: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load conservation tasks' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    ensureSeeded();
    const db = getDb();
    const body = await req.json();

    const {
      zone_id,
      resource_type = 'ELECTRICITY',
      anomaly_reason,
      assigned_to = 'Estate Electrician',
      action_taken = '',
      baseline_months = [],
      post_months = [],
      assumptions_text = '',
    } = body;

    if (!zone_id || !anomaly_reason) {
      return NextResponse.json(
        { error: 'zone_id and anomaly_reason are required' },
        { status: 400 }
      );
    }

    // Check max 1 open task per (zone_id, resource_type)
    const existingOpen = db
      .prepare(
        `SELECT id FROM conservation_tasks WHERE zone_id = ? AND resource_type = ? AND status IN ('OPEN', 'IN_PROGRESS')`
      )
      .get(Number(zone_id), resource_type);

    if (existingOpen) {
      return NextResponse.json(
        {
          error: `An active task already exists for this zone and ${resource_type}. Update or verify the existing task first.`,
        },
        { status: 409 }
      );
    }

    const res = db
      .prepare(`
        INSERT INTO conservation_tasks (
          zone_id, resource_type, anomaly_reason, assigned_to, action_taken, status,
          baseline_months_json, post_months_json, assumptions_text, revision_num
        ) VALUES (?, ?, ?, ?, ?, 'OPEN', ?, ?, ?, 1)
      `)
      .run(
        Number(zone_id),
        resource_type,
        anomaly_reason,
        assigned_to,
        action_taken,
        JSON.stringify(baseline_months),
        JSON.stringify(post_months),
        assumptions_text
      );

    const created = db.prepare('SELECT * FROM conservation_tasks WHERE id = ?').get(res.lastInsertRowid);
    return NextResponse.json({ task: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create task' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    ensureSeeded();
    const db = getDb();
    const body = await req.json();
    const taskId = Number(body.id);

    if (!taskId) {
      return NextResponse.json({ error: 'Task id is required' }, { status: 400 });
    }

    const existing = db.prepare('SELECT * FROM conservation_tasks WHERE id = ?').get(taskId) as
      | ConservationTask
      | undefined;
    if (!existing) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    // Reopen verified task -> increment revision_num
    if (body.action === 'reopen') {
      db.prepare(`
        UPDATE conservation_tasks
        SET status = 'IN_PROGRESS',
            revision_num = revision_num + 1,
            verified_at = NULL
        WHERE id = ?
      `).run(taskId);
      const updated = db.prepare('SELECT * FROM conservation_tasks WHERE id = ?').get(taskId);
      return NextResponse.json({ task: updated });
    }

    // Verify task with attestation signature
    if (body.action === 'verify') {
      if (!body.verified_by) {
        return NextResponse.json({ error: 'Verifier name (verified_by) is required' }, { status: 400 });
      }
      db.prepare(`
        UPDATE conservation_tasks
        SET status = 'VERIFIED',
            verified_by = ?,
            verified_role = ?,
            verified_at = datetime('now'),
            evidence_note = ?,
            action_taken = COALESCE(?, action_taken),
            assumptions_text = COALESCE(?, assumptions_text),
            baseline_months_json = COALESCE(?, baseline_months_json),
            post_months_json = COALESCE(?, post_months_json)
        WHERE id = ?
      `).run(
        body.verified_by,
        body.verified_role || 'IQAC Coordinator',
        body.evidence_note || 'Verified with before/after M&V logs and photo evidence.',
        body.action_taken ?? null,
        body.assumptions_text ?? null,
        body.baseline_months ? JSON.stringify(body.baseline_months) : null,
        body.post_months ? JSON.stringify(body.post_months) : null,
        taskId
      );
      const updated = db.prepare('SELECT * FROM conservation_tasks WHERE id = ?').get(taskId);
      return NextResponse.json({ task: updated });
    }

    // General update (status, assigned_to, action_taken, baseline/post months, assumptions)
    db.prepare(`
      UPDATE conservation_tasks
      SET status = COALESCE(?, status),
          assigned_to = COALESCE(?, assigned_to),
          action_taken = COALESCE(?, action_taken),
          assumptions_text = COALESCE(?, assumptions_text),
          baseline_months_json = COALESCE(?, baseline_months_json),
          post_months_json = COALESCE(?, post_months_json)
      WHERE id = ?
    `).run(
      body.status ?? null,
      body.assigned_to ?? null,
      body.action_taken ?? null,
      body.assumptions_text ?? null,
      body.baseline_months ? JSON.stringify(body.baseline_months) : null,
      body.post_months ? JSON.stringify(body.post_months) : null,
      taskId
    );

    const updated = db.prepare('SELECT * FROM conservation_tasks WHERE id = ?').get(taskId);
    return NextResponse.json({ task: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update task' },
      { status: 400 }
    );
  }
}
