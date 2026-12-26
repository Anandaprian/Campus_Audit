export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';

export async function GET() {
  try {
    ensureSeeded();
    const db = getDb();
    const mainCampus = db.prepare('SELECT id FROM campuses ORDER BY id ASC LIMIT 1').get() as {
      id: number;
    };

    const feed = db
      .prepare(`
        SELECT em.*, z.zone_name, ct.anomaly_reason
        FROM evidence_media em
        LEFT JOIN zones z ON z.id = em.zone_id
        LEFT JOIN conservation_tasks ct ON ct.id = em.task_id
        WHERE em.campus_id = ?
        ORDER BY em.captured_at DESC
        LIMIT 30
      `)
      .all(mainCampus.id);

    const schedules = db
      .prepare('SELECT * FROM maintenance_schedules WHERE campus_id = ? ORDER BY next_due_date ASC')
      .all(mainCampus.id);

    return NextResponse.json({ feed, schedules });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load WhatsApp feed' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    ensureSeeded();
    const db = getDb();
    const mainCampus = db.prepare('SELECT id FROM campuses ORDER BY id ASC LIMIT 1').get() as {
      id: number;
    };
    const body = await req.json();

    // Action: Complete or nudge a preventive maintenance schedule via WhatsApp
    if (body.action === 'complete_maintenance' && body.schedule_id) {
      db.prepare(`
        UPDATE maintenance_schedules
        SET status = 'COMPLETED', last_completed_at = datetime('now')
        WHERE id = ?
      `).run(Number(body.schedule_id));
      return NextResponse.json({ updated: true, status: 'COMPLETED' });
    }

    if (body.action === 'send_reminder' && body.schedule_id) {
      const sched = db
        .prepare('SELECT * FROM maintenance_schedules WHERE id = ?')
        .get(Number(body.schedule_id)) as { title: string; assigned_role: string } | undefined;
      if (!sched) {
        return NextResponse.json({ error: 'Schedule not found' }, { status: 404 });
      }
      return NextResponse.json({
        sent: true,
        channel: 'WHATSAPP_BOT',
        preview: `Reminder sent to ${sched.assigned_role}: "${sched.title}". Reply with a geo-tagged photo once done.`,
      });
    }

    // Action: Ground-staff incoming WhatsApp log (sub-meter photo, leak report, or repair proof)
    const {
      task_id = null,
      zone_id = null,
      media_type = 'WHATSAPP_METER',
      file_path = `/evidence/wa_${Date.now()}.jpg`,
      caption = 'WhatsApp ground-staff update',
      gps_lat = 11.9416,
      gps_lng = 79.8083,
    } = body;

    const res = db
      .prepare(`
        INSERT INTO evidence_media (
          task_id, campus_id, zone_id, media_type, file_path, caption, gps_lat, gps_lng, captured_at, source_channel
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), 'WHATSAPP')
      `)
      .run(
        task_id ? Number(task_id) : null,
        mainCampus.id,
        zone_id ? Number(zone_id) : null,
        media_type,
        file_path,
        caption,
        Number(gps_lat),
        Number(gps_lng)
      );

    return NextResponse.json(
      {
        received: true,
        id: res.lastInsertRowid,
        badge: 'WHATSAPP LOG',
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'WhatsApp webhook error' },
      { status: 400 }
    );
  }
}
