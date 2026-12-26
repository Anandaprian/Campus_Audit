export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seedData';
import { computeExpectedZoneLoads } from '@/lib/auditEngine';
import type { RoomPresetOrAppliance, Zone } from '@/lib/types';

function convertElecToKwh(val: number, unit: string): number {
  if (unit === 'MWh') return val * 1000;
  return val; // kWh or Indian "Units"
}

function convertWaterToKl(val: number, unit: string): number {
  if (unit === 'Liters') return val / 1000;
  if (unit === 'Gallons') return (val * 3.78541) / 1000;
  return val; // kL
}

function convertWasteToKg(val: number, unit: string): number {
  if (unit === 'tonnes') return val * 1000;
  return val; // kg
}

interface ParsedCsvRow {
  rowNum: number;
  zone_name: string;
  zone_id: number | null;
  period_month: string;
  elec_raw: number;
  water_raw: number;
  waste_wet_raw: number;
  waste_dry_raw: number;
  elec_kwh: number;
  water_kl: number;
  waste_wet_kg: number;
  waste_dry_kg: number;
  isDuplicate: boolean;
  errors: string[];
}

export async function POST(req: NextRequest) {
  try {
    ensureSeeded();
    const db = getDb();
    const body = await req.json();

    const {
      csv_text = '',
      elec_unit = 'kWh',
      water_unit = 'kL',
      waste_unit = 'kg',
      mode = 'preview', // 'preview' | 'import'
      duplicate_strategy = 'skip', // 'skip' | 'overwrite'
    } = body;

    if (!String(csv_text).trim()) {
      return NextResponse.json({ error: 'csv_text is empty' }, { status: 400 });
    }

    const zones = db.prepare('SELECT * FROM zones').all() as Zone[];
    const zoneByName = new Map(zones.map((z) => [z.zone_name.toLowerCase(), z]));
    const zoneById = new Map(zones.map((z) => [String(z.id), z]));

    const lines = String(csv_text)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      return NextResponse.json(
        { error: 'CSV must include a header row and at least 1 data row' },
        { status: 400 }
      );
    }

    const splitCsvLine = (line: string): string[] => {
      const out: string[] = [];
      let cur = '';
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
          else inQ = !inQ;
        } else if (ch === ',' && !inQ) {
          out.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };

    const normalizeMonth = (raw: string): string => {
      const s = String(raw || '').trim();
      if (/^\d{4}-\d{2}$/.test(s)) return s;
      const ymd = s.match(/^(\d{4})[\/\-.](\d{1,2})(?:[\/\-.]\d{1,2})?$/);
      if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, '0')}`;
      const mmy = s.match(/^(\d{1,2})[\/\-.](\d{4})$/);
      if (mmy) return `${mmy[2]}-${mmy[1].padStart(2, '0')}`;
      const mMap: Record<string, number> = {
        jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
        apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
        aug: 8, august: 8, sep: 9, sept: 9, september: 9,
        oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
      };
      const txt = s.toLowerCase().match(/^([a-z]+)[\s\-,]+(\d{2,4})$/);
      if (txt && mMap[txt[1]]) {
        const yr = txt[2].length === 2 ? `20${txt[2]}` : txt[2];
        return `${yr}-${String(mMap[txt[1]]).padStart(2, '0')}`;
      }
      const pd = Date.parse(s);
      if (!Number.isNaN(pd)) {
        const d = new Date(pd);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      }
      return s;
    };

    const headers = splitCsvLine(lines[0]).map((h) =>
      h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    );
    const idx = (names: string[]) => {
      for (const n of names) {
        const exact = headers.findIndex((h) => h === n);
        if (exact !== -1) return exact;
      }
      for (const n of names) {
        const partial = headers.findIndex((h) => h.includes(n));
        if (partial !== -1) return partial;
      }
      return -1;
    };

    const zoneIdx = idx(['zone name', 'zone id', 'zone', 'building', 'block', 'room', 'location', 'area name']);
    const monthIdx = idx(['period month', 'month', 'date', 'billing month', 'period']);
    const elecIdx = idx(['elec kwh', 'electricity', 'elec', 'eb units', 'units', 'kwh', 'power']);
    const waterIdx = idx(['water kl', 'water', 'kl', 'tanker', 'liters']);
    const wetIdx = idx(['waste wet kg', 'waste wet', 'wet waste', 'wet', 'organic', 'food waste']);
    const dryIdx = idx(['waste dry kg', 'waste dry', 'dry waste', 'dry', 'recyclable']);

    if (zoneIdx === -1 || monthIdx === -1) {
      return NextResponse.json(
        { error: 'File needs a Building/Zone column (e.g. zone_name, Building) and a Month column (e.g. period_month, Month)' },
        { status: 400 }
      );
    }

    const parsed: ParsedCsvRow[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i]);
      const errors: string[] = [];

      const zoneKey = cols[zoneIdx] || '';
      const matchedZone = zoneByName.get(zoneKey.toLowerCase()) || zoneById.get(zoneKey);
      if (!matchedZone) {
        errors.push(`Unknown building/zone "${zoneKey}"`);
      }

      const rawMonth = cols[monthIdx] || '';
      const periodMonth = normalizeMonth(rawMonth);
      if (!/^\d{4}-\d{2}$/.test(periodMonth)) {
        errors.push(`Invalid month "${rawMonth}" (use YYYY-MM or "June 2026")`);
      }

      const parseNum = (colIdx: number, label: string): number => {
        if (colIdx === -1) return 0;
        const raw = cols[colIdx];
        if (raw === undefined || raw === '') return 0;
        const n = Number(String(raw).replace(/,/g, ''));
        if (!Number.isFinite(n)) {
          errors.push(`Non-numeric value "${raw}" in ${label}`);
          return 0;
        }
        if (n < 0) {
          errors.push(`Negative value ${n} in ${label}`);
          return 0;
        }
        return n;
      };

      const elecRaw = parseNum(elecIdx, 'electricity');
      const waterRaw = parseNum(waterIdx, 'water');
      const wetRaw = parseNum(wetIdx, 'waste_wet');
      const dryRaw = parseNum(dryIdx, 'waste_dry');

      let isDuplicate = false;
      if (matchedZone && /^\d{4}-\d{2}$/.test(periodMonth)) {
        const exists = db
          .prepare('SELECT id FROM utility_logs WHERE zone_id = ? AND period_month = ?')
          .get(matchedZone.id, periodMonth);
        isDuplicate = Boolean(exists);
      }

      parsed.push({
        rowNum: i + 1,
        zone_name: matchedZone ? matchedZone.zone_name : zoneKey,
        zone_id: matchedZone ? matchedZone.id : null,
        period_month: periodMonth,
        elec_raw: elecRaw,
        water_raw: waterRaw,
        waste_wet_raw: wetRaw,
        waste_dry_raw: dryRaw,
        elec_kwh: Math.round(convertElecToKwh(elecRaw, elec_unit) * 100) / 100,
        water_kl: Math.round(convertWaterToKl(waterRaw, water_unit) * 100) / 100,
        waste_wet_kg: Math.round(convertWasteToKg(wetRaw, waste_unit) * 100) / 100,
        waste_dry_kg: Math.round(convertWasteToKg(dryRaw, waste_unit) * 100) / 100,
        isDuplicate,
        errors,
      });
    }

    const validRows = parsed.filter((r) => r.errors.length === 0);
    const badRows = parsed.filter((r) => r.errors.length > 0);
    const duplicateCount = validRows.filter((r) => r.isDuplicate).length;

    if (mode === 'preview') {
      return NextResponse.json({
        dpdpNotice:
          'Upload campus, block, and meter totals only — no student names, roll numbers, or personal data.',
        units: { elec_unit, water_unit, waste_unit },
        totalRows: parsed.length,
        validCount: validRows.length,
        errorCount: badRows.length,
        duplicateCount,
        rows: parsed,
      });
    }

    // Import clean rows, skipping broken rows, honoring duplicate_strategy
    let imported = 0;
    let overwritten = 0;
    let skippedDuplicates = 0;

    for (const row of validRows) {
      if (!row.zone_id) continue;
      if (row.isDuplicate && duplicate_strategy === 'skip') {
        skippedDuplicates++;
        continue;
      }

      const zone = db.prepare('SELECT * FROM zones WHERE id = ?').get(row.zone_id) as Zone;
      const items = db
        .prepare('SELECT * FROM room_presets_and_appliances WHERE zone_id = ?')
        .all(zone.id) as RoomPresetOrAppliance[];
      const expected = computeExpectedZoneLoads(zone, items);

      if (row.isDuplicate && duplicate_strategy === 'overwrite') {
        db.prepare(`
          UPDATE utility_logs
          SET elec_kwh = ?, water_kl = ?, waste_wet_kg = ?, waste_dry_kg = ?,
              data_source = 'UPLOADED CSV', raw_value = ?, raw_unit = ?,
              updated_at = datetime('now'), is_edited = 1
          WHERE zone_id = ? AND period_month = ?
        `).run(
          row.elec_kwh,
          row.water_kl,
          row.waste_wet_kg,
          row.waste_dry_kg,
          row.elec_raw,
          `${elec_unit}/${water_unit}/${waste_unit}`,
          row.zone_id,
          row.period_month
        );
        overwritten++;
      } else {
        db.prepare(`
          INSERT INTO utility_logs (
            zone_id, period_month, elec_kwh, water_kl, waste_wet_kg, waste_dry_kg, waste_ewaste_kg,
            occupancy_snapshot, operating_days_snapshot, expected_elec_kwh, expected_water_kl, expected_waste_kg,
            tariff_elec_snapshot, tariff_water_snapshot, data_source, raw_value, raw_unit
          ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, 22, ?, ?, ?, ?, ?, 'UPLOADED CSV', ?, ?)
        `).run(
          row.zone_id,
          row.period_month,
          row.elec_kwh,
          row.water_kl,
          row.waste_wet_kg,
          row.waste_dry_kg,
          zone.default_occupancy,
          expected.expected_elec_kwh,
          expected.expected_water_kl,
          expected.expected_waste_kg,
          zone.elec_rate_inr,
          zone.water_rate_inr,
          row.elec_raw,
          `${elec_unit}/${water_unit}/${waste_unit}`
        );
        imported++;
      }
    }

    return NextResponse.json({
      imported,
      overwritten,
      skippedDuplicates,
      skippedErrors: badRows.length,
      badge: 'UPLOADED CSV',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'CSV import failed' },
      { status: 400 }
    );
  }
}
