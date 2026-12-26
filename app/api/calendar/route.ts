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
    const entries = db
      .prepare('SELECT * FROM campus_calendar WHERE campus_id = ? ORDER BY period_month ASC')
      .all(mainCampus.id);
    const simState = db.prepare('SELECT * FROM sim_state WHERE id = 1').get();
    return NextResponse.json({ entries, simState });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load calendar' },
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

    const {
      period_month,
      operating_days = 22,
      season_tag = 'MONSOON',
      event_type = 'REGULAR',
      event_extra_kwh = 0,
      event_extra_water_kl = 0,
      event_extra_waste_kg = 0,
      notes = '',
    } = body;

    if (!period_month || !/^\d{4}-\d{2}$/.test(period_month)) {
      return NextResponse.json(
        { error: 'period_month is required in YYYY-MM format' },
        { status: 400 }
      );
    }

    const seasonAcFactor =
      body.season_ac_factor !== undefined
        ? Number(body.season_ac_factor)
        : season_tag === 'SUMMER'
        ? 1.25
        : season_tag === 'WINTER'
        ? 0.85
        : 1.0;

    db.prepare(`
      INSERT INTO campus_calendar (
        campus_id, period_month, operating_days, season_tag, season_ac_factor,
        event_type, event_extra_kwh, event_extra_water_kl, event_extra_waste_kg, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(campus_id, period_month) DO UPDATE SET
        operating_days = excluded.operating_days,
        season_tag = excluded.season_tag,
        season_ac_factor = excluded.season_ac_factor,
        event_type = excluded.event_type,
        event_extra_kwh = excluded.event_extra_kwh,
        event_extra_water_kl = excluded.event_extra_water_kl,
        event_extra_waste_kg = excluded.event_extra_waste_kg,
        notes = excluded.notes
    `).run(
      mainCampus.id,
      period_month,
      Number(operating_days),
      season_tag,
      seasonAcFactor,
      event_type,
      Number(event_extra_kwh),
      Number(event_extra_water_kl),
      Number(event_extra_waste_kg),
      String(notes)
    );

    const saved = db
      .prepare('SELECT * FROM campus_calendar WHERE campus_id = ? AND period_month = ?')
      .get(mainCampus.id, period_month);

    return NextResponse.json({ entry: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save calendar entry' },
      { status: 400 }
    );
  }
}
