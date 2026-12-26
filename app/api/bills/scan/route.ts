export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import { analyzeCampusBillsAndSilentLosses } from '@/lib/auditEngine';
import type { Campus, CampusBillAndFuel } from '@/lib/types';

function extractIndianBillFromText(rawText: string, fileName: string) {
  const num = (re: RegExp, fallback: number) => {
    const m = rawText.match(re);
    if (!m) return fallback;
    const cleaned = Number(m[1].replace(/,/g, ''));
    return Number.isFinite(cleaned) ? cleaned : fallback;
  };

  const monthMatch = rawText.match(/(202\d-\d{2})/) || fileName.match(/(202\d[-_]\d{2})/);
  const period_month = monthMatch ? monthMatch[1].replace('_', '-') : '2027-01';

  const eb_kwh = num(/(?:units|kwh|consumption)[^\d]*([\d,]+(?:\.\d+)?)/i, 39450);
  const eb_max_demand_kva = num(/(?:max(?:imum)?\s*demand|md|kva)[^\d]*([\d.]+)/i, 462);
  const eb_power_factor = num(/(?:power\s*factor|pf)[^\d]*(0\.\d+|1\.0)/i, 0.91);
  const eb_penalty_inr = num(/(?:penalty|pf\s*fine|surcharge)[^\d]*([\d,]+)/i, eb_power_factor < 0.9 ? 22400 : 0);
  const eb_total_inr = num(/(?:total\s*(?:bill|amount|payable)|eb\s*total)[^\d]*([\d,]+)/i, Math.round(eb_kwh * 8.5 + eb_penalty_inr));
  const solar_kwh = num(/(?:solar|inverter)[^\d]*([\d,]+)/i, 7100);
  const dg_liters = num(/(?:diesel|dg\s*liters?)[^\d]*([\d,]+)/i, 320);
  const dg_hours = num(/(?:dg\s*hours?|run\s*hours?)[^\d]*([\d.]+)/i, 18);
  const dg_cost_inr = num(/(?:dg\s*cost|diesel\s*cost)[^\d]*([\d,]+)/i, Math.round(dg_liters * 94));
  const tanker_loads = num(/(?:tanker\s*loads?)[^\d]*(\d+)/i, 8);
  const tanker_kl = tanker_loads * 12;
  const tanker_cost_inr = num(/(?:tanker\s*cost)[^\d]*([\d,]+)/i, tanker_loads * 1400);
  const stp_recycled_kl = num(/(?:stp|recycled)[^\d]*([\d,]+)/i, 148);

  return {
    period_month,
    eb_kwh,
    eb_max_demand_kva,
    eb_power_factor,
    eb_penalty_inr,
    eb_total_inr,
    solar_kwh,
    dg_liters,
    dg_hours,
    dg_cost_inr,
    tanker_loads,
    tanker_kl,
    tanker_cost_inr,
    stp_recycled_kl,
    bill_file_path: fileName || 'uploaded_utility_bill.pdf',
  };
}

export async function GET() {
  try {
    ensureSeeded();
    const db = getDb();
    const campus = db.prepare('SELECT * FROM campuses ORDER BY id ASC LIMIT 1').get() as Campus;
    const bills = db
      .prepare('SELECT * FROM campus_bills_and_fuels WHERE campus_id = ? ORDER BY period_month ASC')
      .all(campus.id) as CampusBillAndFuel[];

    const analysis = analyzeCampusBillsAndSilentLosses(campus, bills);
    return NextResponse.json({ campus, bills, analysis });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch bills' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    ensureSeeded();
    const db = getDb();
    const campus = db.prepare('SELECT * FROM campuses ORDER BY id ASC LIMIT 1').get() as Campus;
    const body = await req.json();

    // Step 1: OCR Preview (always returns editable preview for 5-second human review)
    if (body.mode === 'preview') {
      const extracted = extractIndianBillFromText(
        String(body.raw_text || ''),
        String(body.file_name || 'tangedco_bill.pdf')
      );
      return NextResponse.json({
        preview: extracted,
        ocrEngine: 'Indian HT Bill / Diesel / Tanker OCR Extractor',
        requiresHumanReview: true,
        badge: 'SCANNED BILL',
      });
    }

    // Step 2: Save Verified Bill
    const {
      period_month,
      eb_kwh = 0,
      eb_max_demand_kva = 0,
      eb_power_factor = 0.98,
      eb_penalty_inr = 0,
      eb_total_inr = 0,
      solar_kwh = 0,
      dg_liters = 0,
      dg_hours = 0,
      dg_cost_inr = 0,
      tanker_loads = 0,
      tanker_kl = 0,
      tanker_cost_inr = 0,
      stp_recycled_kl = 0,
      bill_file_path = null,
    } = body;

    if (!period_month) {
      return NextResponse.json({ error: 'period_month is required (YYYY-MM)' }, { status: 400 });
    }

    db.prepare(`
      INSERT INTO campus_bills_and_fuels (
        campus_id, period_month, eb_kwh, eb_max_demand_kva, eb_power_factor, eb_penalty_inr, eb_total_inr,
        solar_kwh, dg_liters, dg_hours, dg_cost_inr, tanker_loads, tanker_kl, tanker_cost_inr, stp_recycled_kl,
        bill_file_path, ocr_verified, data_source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'SCANNED BILL')
      ON CONFLICT(campus_id, period_month) DO UPDATE SET
        eb_kwh = excluded.eb_kwh,
        eb_max_demand_kva = excluded.eb_max_demand_kva,
        eb_power_factor = excluded.eb_power_factor,
        eb_penalty_inr = excluded.eb_penalty_inr,
        eb_total_inr = excluded.eb_total_inr,
        solar_kwh = excluded.solar_kwh,
        dg_liters = excluded.dg_liters,
        dg_hours = excluded.dg_hours,
        dg_cost_inr = excluded.dg_cost_inr,
        tanker_loads = excluded.tanker_loads,
        tanker_kl = excluded.tanker_kl,
        tanker_cost_inr = excluded.tanker_cost_inr,
        stp_recycled_kl = excluded.stp_recycled_kl,
        bill_file_path = excluded.bill_file_path,
        ocr_verified = 1,
        data_source = 'SCANNED BILL'
    `).run(
      campus.id,
      period_month,
      Number(eb_kwh),
      Number(eb_max_demand_kva),
      Number(eb_power_factor),
      Number(eb_penalty_inr),
      Number(eb_total_inr),
      Number(solar_kwh),
      Number(dg_liters),
      Number(dg_hours),
      Number(dg_cost_inr),
      Number(tanker_loads),
      Number(tanker_kl),
      Number(tanker_cost_inr),
      Number(stp_recycled_kl),
      bill_file_path
    );

    const saved = db
      .prepare('SELECT * FROM campus_bills_and_fuels WHERE campus_id = ? AND period_month = ?')
      .get(campus.id, period_month);

    return NextResponse.json({ saved, badge: 'SCANNED BILL' }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to process utility bill' },
      { status: 400 }
    );
  }
}
