'use client';

import React, { useState } from 'react';
import { FileSpreadsheet, Trash2, Upload } from 'lucide-react';
import * as XLSX from 'xlsx';
import { GuideBanner } from '@/components/GuideBanner';
import { getCurrentMonthKey } from '@/lib/dateUtils';
import { TermTip } from '@/components/TermTip';
import { useWorkspace } from '@/components/WorkspaceProvider';
import {
  extractBillFieldsFromText,
  fmtInr,
  freezeMonthBaselines,
  getAllRooms,
  nowIsoTimestamp,
} from '@/lib/catalog';

interface ParsedRow {
  row: number;
  zone: string;
  month: string;
  kwh: string;
  water: string;
  wet: string;
  dry: string;
  willCreate: boolean;
  err: string;
}

export default function BillsAndExcelPage() {
  const { mode, workspace, loading, updateWorkspace, showToast } = useWorkspace();
  const [tab, setTab] = useState<'SCAN' | 'EXCEL' | 'HISTORY'>('SCAN');

  // Bill scanner state
  const [scanFileName, setScanFileName] = useState('');
  const [scanStatus, setScanStatus] = useState('');
  const [draft, setDraft] = useState<{
    month: string;
    kwh: number;
    maxDemandKva: number;
    powerFactor: number;
    penaltyInr: number;
    amountInr: number;
    manualEnergyInr: string;
    manualFixedInr: string;
    dieselLiters: number;
    dgHours: string;
    solarKwh: string;
    tankerLoads: number;
    totalWaterKl: string;
    rainwaterStpKl: string;
    totalWasteKg: string;
    wasteDisposalRoute: string;
    evidenceRef: string;
  } | null>(null);

  // Excel / CSV state
  const [excelFileName, setExcelFileName] = useState('');
  const [excelWorkbook, setExcelWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [excelSheets, setExcelSheets] = useState<string[]>([]);
  const [excelSheet, setExcelSheet] = useState('');
  const [rawText, setRawText] = useState('');
  const [matchedCols, setMatchedCols] = useState('');
  const [autoCreateRooms, setAutoCreateRooms] = useState(true);
  const [previewRows, setPreviewRows] = useState<ParsedRow[] | null>(null);

  if (loading || !workspace) {
    return <div className="p-6 text-[14px] text-[#47596b]">Loading bills &amp; Excel upload...</div>;
  }

  const sortedBills = [...workspace.bills].sort((a, b) => b.month.localeCompare(a.month));

  function handleBillUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !workspace) return;
    setScanFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const extracted = extractBillFieldsFromText(
        typeof reader.result === 'string' ? reader.result : '',
        file.name,
        workspace.college.tariffPerKwh
      );
      setDraft({
        ...extracted,
        manualEnergyInr: '',
        manualFixedInr: '',
        dgHours: '',
        solarKwh: '',
        totalWaterKl: '',
        rainwaterStpKl: '',
        totalWasteKg: '',
        wasteDisposalRoute: '',
        evidenceRef: file.name,
      });
      setScanStatus(
        extracted.foundCount > 0
          ? `Auto-read ${extracted.foundCount} fields from file. Please verify below.`
          : 'File attached — confirm or type the key numbers below.'
      );
      showToast(`Loaded "${file.name}" into the 5-second review box.`);
    };
    reader.readAsText(file);
  }

  function deleteBill(id: string, month: string) {
    if (
      !window.confirm(
        `Delete saved bill for ${month}? Matching monthly logs and frozen baselines for ${month} will also be removed so the trend graph updates cleanly.`
      )
    ) {
      return;
    }
    updateWorkspace((prev) => {
      prev.bills = prev.bills.filter((item) => item.id !== id);
      const stillHasBillForMonth = prev.bills.some((item) => item.month === month);
      if (!stillHasBillForMonth) {
        prev.monthlyLogs = (prev.monthlyLogs || []).filter((log) => log.month !== month);
        if (prev.monthlyBaselines) {
          prev.monthlyBaselines = prev.monthlyBaselines.filter((b) => b.periodMonth !== month);
        }
      }
      return prev;
    });
    showToast(`Deleted saved bill and updated graph data for ${month}.`);
  }

  function saveBill(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const now = nowIsoTimestamp();
    const parseOptNum = (s: string) => {
      const t = s.trim();
      if (!t) return null;
      const n = Number(t);
      return Number.isFinite(n) && n >= 0 ? n : null;
    };

    updateWorkspace((prev) => {
      const idx = prev.bills.findIndex((b) => b.month === draft.month);
      const existing = idx !== -1 ? prev.bills[idx] : null;
      const record = {
        id: existing?.id || 'bill_' + Date.now(),
        type: 'ELECTRICITY',
        solarKwh: parseOptNum(draft.solarKwh) ?? existing?.solarKwh ?? 0,
        source: 'SCANNED BILL',
        fileName: scanFileName || draft.evidenceRef.trim() || existing?.fileName || 'Manual Entry',
        evidenceRef: draft.evidenceRef.trim() || scanFileName || existing?.evidenceRef || '',
        month: draft.month,
        kwh: Number(draft.kwh) || 0,
        maxDemandKva: Number(draft.maxDemandKva) || 0,
        powerFactor: Number(draft.powerFactor) || 0.95,
        penaltyInr: Number(draft.penaltyInr) || 0,
        amountInr: Number(draft.amountInr) || 0,
        manualEnergyInr: parseOptNum(draft.manualEnergyInr),
        manualFixedInr: parseOptNum(draft.manualFixedInr),
        dieselLiters: Number(draft.dieselLiters) || 0,
        dgHours: parseOptNum(draft.dgHours),
        tankerLoads: Number(draft.tankerLoads) || 0,
        totalWaterKl: parseOptNum(draft.totalWaterKl),
        rainwaterStpKl: parseOptNum(draft.rainwaterStpKl),
        totalWasteKg: parseOptNum(draft.totalWasteKg),
        wasteDisposalRoute: draft.wasteDisposalRoute || '',
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        isEdited: Boolean(existing),
      };
      if (idx !== -1) prev.bills[idx] = record;
      else prev.bills.push(record);
      // FIX 1.2: Freeze expected baselines for this month (never overwrites existing frozen baseline)
      freezeMonthBaselines(prev, record.month);
      return prev;
    });
    showToast(`Saved bill for ${draft.month} & froze monthly baseline snapshot!`);
    setDraft(null);
    setScanFileName('');
  }

  function splitCsvLine(line: string) {
    const out: string[] = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQ = !inQ;
      } else if (ch === ',' && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function normalizeMonth(raw: string) {
    const s = String(raw || '').trim();
    if (/^\d{4}-\d{2}$/.test(s)) return s;
    const ymd = s.match(/^(\d{4})[/\-.](\d{1,2})(?:[/\-.]\d{1,2})?$/);
    if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, '0')}`;
    const mmy = s.match(/^(\d{1,2})[/\-.](\d{4})$/);
    if (mmy) return `${mmy[2]}-${mmy[1].padStart(2, '0')}`;
    const mMap: Record<string, number> = {
      jan: 1,
      january: 1,
      feb: 2,
      february: 2,
      mar: 3,
      march: 3,
      apr: 4,
      april: 4,
      may: 5,
      jun: 6,
      june: 6,
      jul: 7,
      july: 7,
      aug: 8,
      august: 8,
      sep: 9,
      sept: 9,
      september: 9,
      oct: 10,
      october: 10,
      nov: 11,
      november: 11,
      dec: 12,
      december: 12,
    };
    const txt = s.toLowerCase().match(/^([a-z]+)[\s\-,]+(\d{2,4})$/);
    if (txt && mMap[txt[1]]) return `${txt[2].length === 2 ? '20' + txt[2] : txt[2]}-${String(mMap[txt[1]]).padStart(2, '0')}`;
    const pd = Date.parse(s);
    if (!Number.isNaN(pd)) {
      const d = new Date(pd);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
    return s;
  }

  function runExcelCheck(text: string, autoCreate = autoCreateRooms) {
    if (!workspace) return;
    const lines = text.trim().split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) {
      setMatchedCols('');
      setPreviewRows([]);
      return;
    }
    const headers = splitCsvLine(lines[0]);
    const norm = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
    const findIdx = (keys: string[]) => {
      for (const k of keys) {
        const i = norm.findIndex((h) => h === k);
        if (i !== -1) return i;
      }
      for (const k of keys) {
        const i = norm.findIndex((h) => h.includes(k));
        if (i !== -1) return i;
      }
      return -1;
    };
    const zIdx = findIdx(['zone name', 'building', 'block', 'room', 'zone', 'location']);
    const mIdx = findIdx(['period month', 'month', 'date', 'period']);
    const eIdx = findIdx(['eb units', 'elec kwh', 'electricity', 'units', 'kwh', 'power']);
    const wIdx = findIdx(['water kl', 'water', 'kl']);
    const wetIdx = findIdx(['wet waste', 'waste wet', 'wet']);
    const dryIdx = findIdx(['dry waste', 'waste dry', 'dry']);

    const matched: string[] = [];
    if (zIdx !== -1) matched.push(`Room/Building="${headers[zIdx]}"`);
    if (mIdx !== -1) matched.push(`Month="${headers[mIdx]}"`);
    if (eIdx !== -1) matched.push(`Power="${headers[eIdx]}"`);
    if (wIdx !== -1) matched.push(`Water="${headers[wIdx]}"`);
    setMatchedCols(matched.join(' · '));

    const existingNames = new Set(getAllRooms(workspace).map((x) => x.room.name.toLowerCase()));
    const cleanN = (v: string | undefined) => (!v ? '0' : String(v).replace(/,/g, '').trim());

    const rows: ParsedRow[] = lines.slice(1).map((line, i) => {
      const cols = splitCsvLine(line);
      const zone = zIdx !== -1 ? cols[zIdx] || '' : '';
      const rawM = mIdx !== -1 ? cols[mIdx] || '' : '';
      const month = normalizeMonth(rawM);
      const kwh = eIdx !== -1 ? cleanN(cols[eIdx]) : '0';
      const water = wIdx !== -1 ? cleanN(cols[wIdx]) : '0';
      const wet = wetIdx !== -1 ? cleanN(cols[wetIdx]) : '0';
      const dry = dryIdx !== -1 ? cleanN(cols[dryIdx]) : '0';

      const errs: string[] = [];
      const exists = existingNames.has(zone.toLowerCase());
      const willCreate = Boolean(zone && !exists && autoCreate);
      if (!zone) errs.push('Missing building/room name');
      else if (!exists && !autoCreate) errs.push(`Room "${zone}" not found`);
      if (!/^\d{4}-\d{2}$/.test(month)) errs.push(`Invalid month "${rawM}"`);
      if (Number(kwh) < 0 || !Number.isFinite(Number(kwh))) errs.push(`Invalid power "${kwh}"`);
      return { row: i + 2, zone: zone || '—', month: month || '—', kwh, water, wet, dry, willCreate, err: errs.join('; ') };
    });
    setPreviewRows(rows);
  }

  function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    setExcelFileName(file.name);
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const wb = XLSX.read(new Uint8Array(ev.target?.result as ArrayBuffer), { type: 'array', cellDates: true });
        setExcelWorkbook(wb);
        setExcelSheets(wb.SheetNames || []);
        const first = wb.SheetNames[0] || '';
        setExcelSheet(first);
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[first], { blankrows: false }).trim();
        setRawText(csv);
        runExcelCheck(csv);
        showToast(`Read Excel file "${file.name}" (${first}).`);
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const csv = String(reader.result || '').trim();
        setExcelWorkbook(null);
        setExcelSheets([]);
        setRawText(csv);
        runExcelCheck(csv);
        showToast(`Loaded CSV "${file.name}".`);
      };
      reader.readAsText(file);
    }
  }

  function downloadSampleXlsx() {
    const rows = [
      { Building: 'CS Computer Lab 2', Month: 'January 2027', 'EB Units': 2950, 'Water (kL)': 85, 'Wet Waste': 18, 'Dry Waste': 22 },
      { Building: 'Classroom 101', Month: 'January 2027', 'EB Units': 480, 'Water (kL)': 45, 'Wet Waste': 10, 'Dry Waste': 12 },
    ];
    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Jan 2027 Audit');
    XLSX.writeFile(wb, 'campus-audit-sample.xlsx');
  }

  function saveCleanExcelRows() {
    if (!previewRows) return;
    const clean = previewRows.filter((r) => !r.err);
    let createdCount = 0;
    const now = nowIsoTimestamp();
    const monthsTouched = new Set<string>();

    updateWorkspace((prev) => {
      const existingNames = new Set(getAllRooms(prev).map((x) => x.room.name.toLowerCase()));
      clean.forEach((r) => {
        if (r.willCreate && !existingNames.has(r.zone.toLowerCase())) {
          if (prev.buildings.length === 0) {
            prev.buildings.push({ id: 'b_imp', name: 'Imported Campus Block', floors: [{ id: 'f_imp', name: 'Main Floor', rooms: [] }] });
          }
          prev.buildings[0].floors[0].rooms.push({
            id: 'r_imp_' + Date.now() + '_' + createdCount,
            name: r.zone,
            type: 'CLASSROOM',
            areaSqm: 90,
            people: 40,
            appliances: [],
          });
          existingNames.add(r.zone.toLowerCase());
          createdCount++;
        }
        prev.monthlyLogs.push({
          month: r.month,
          roomName: r.zone,
          elecKwh: Number(r.kwh) || 0,
          waterKl: Number(r.water) || 0,
          wasteWetKg: Number(r.wet) || 0,
          wasteDryKg: Number(r.dry) || 0,
          source: 'UPLOADED EXCEL',
          createdAt: now,
          updatedAt: now,
          isEdited: false,
        });
        monthsTouched.add(r.month);
      });
      // FIX 1.2: Freeze baselines for every imported month
      monthsTouched.forEach((m) => freezeMonthBaselines(prev, m));
      return prev;
    });
    setPreviewRows(null);
    showToast(`Saved ${clean.length} clean rows & froze baselines for ${monthsTouched.size} month(s)${createdCount ? ` (created ${createdCount} room)` : ''}!`);
  }

  return (
    <div className="space-y-6">
      <div>
        <nav aria-label="Breadcrumb" className="text-[13px] text-[#47596b] mb-1">
          Home Overview / <span className="text-[#17324d] font-semibold">Bills &amp; Excel Upload</span>
        </nav>
        <h1 className="portal-page-title">Bills &amp; Excel Upload</h1>
        <p className="text-[14px] text-[#47596b] mt-1">
          Upload a monthly bill or an Excel sheet and we'll find anomalies.
        </p>
      </div>

      {/* Underlined tabs */}
      <div className="border-b border-[#d5dce3] flex flex-wrap gap-6 text-[14px]">
        <button
          type="button"
          onClick={() => setTab('SCAN')}
          className={`pb-3 border-b-2 transition-colors ${
            tab === 'SCAN'
              ? 'border-[#17324d] text-[#17324d] font-bold'
              : 'border-transparent text-[#47596b] hover:text-[#17324d] font-medium'
          }`}
        >
          1. Enter monthly bill
        </button>
        <button
          type="button"
          onClick={() => setTab('EXCEL')}
          className={`pb-3 border-b-2 transition-colors ${
            tab === 'EXCEL'
              ? 'border-[#17324d] text-[#17324d] font-bold'
              : 'border-transparent text-[#47596b] hover:text-[#17324d] font-medium'
          }`}
        >
          2. Or upload Excel / CSV
        </button>
        <button
          type="button"
          onClick={() => setTab('HISTORY')}
          className={`pb-3 border-b-2 transition-colors ${
            tab === 'HISTORY'
              ? 'border-[#17324d] text-[#17324d] font-bold'
              : 'border-transparent text-[#47596b] hover:text-[#17324d] font-medium'
          }`}
        >
          3. View saved bills ({sortedBills.length})
        </button>
      </div>

      <GuideBanner text="Saving a bill or importing an Excel month automatically freezes that month's expected baseline in SQLite so future appliance edits never distort historical comparisons." />

      {tab === 'SCAN' && (
        <section className="card-surface p-5 space-y-5">
          <h2 className="portal-section-title flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#17324d] text-white text-[12px] font-bold">1</span>
            Enter Monthly Bill (Scan or Type)
          </h2>
          <div className="p-5 rounded-[2px] border border-dashed border-[#b8c5d1] bg-[#f8fafb] flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[15px] font-bold text-[#17324d]">Step 1: Upload your bill file (PDF, JPG, PNG, or TXT)</div>
              <div className="text-[14px] text-[#47596b] mt-0.5">
                {scanFileName ? `${scanFileName} — ${scanStatus}` : 'We read the bill text automatically and open a 5-second edit box to verify every number.'}
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <label className="portal-btn-primary cursor-pointer inline-flex items-center gap-2">
                <Upload className="w-4 h-4" />
                Choose Bill File
                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={handleBillUpload} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => {
                  setScanFileName('Manual Entry');
                  setDraft({
                    month: getCurrentMonthKey(),
                    kwh: 0,
                    maxDemandKva: 0,
                    powerFactor: 0.95,
                    penaltyInr: 0,
                    amountInr: 0,
                    manualEnergyInr: '',
                    manualFixedInr: '',
                    dieselLiters: 0,
                    tankerLoads: 0,
                    dgHours: '',
                    solarKwh: '',
                    totalWaterKl: '',
                    rainwaterStpKl: '',
                    totalWasteKg: '',
                    wasteDisposalRoute: '',
                    evidenceRef: '',
                  });
                }}
                className="portal-btn-secondary"
              >
                Type Bill Manually
              </button>
              {mode === 'DEMO' && (
                <button
                  type="button"
                  onClick={() => {
                    setScanFileName('TANGEDCO_HT_Jan_2027.pdf');
                    setScanStatus('Auto-read 5 fields from sample TANGEDCO bill.');
                    setDraft({
                      month: '2027-01',
                      kwh: 5620,
                      maxDemandKva: 410,
                      powerFactor: 0.88,
                      penaltyInr: 14200,
                      amountInr: 61970,
                      manualEnergyInr: '',
                      manualFixedInr: '',
                      dieselLiters: 95,
                      tankerLoads: 4,
                      dgHours: '12',
                      solarKwh: '780',
                      totalWaterKl: '',
                      rainwaterStpKl: '150',
                      totalWasteKg: '',
                      wasteDisposalRoute: 'Composted',
                      evidenceRef: 'TANGEDCO_HT_Jan_2027.pdf',
                    });
                  }}
                  className="portal-btn-secondary"
                >
                  Load Sample TANGEDCO Bill
                </button>
              )}
            </div>
          </div>

          {draft && (
            <form onSubmit={saveBill} className="p-5 rounded-[2px] bg-[#f8fafb] border border-[#d5dce3] space-y-5">
              <div className="portal-section-title">Step 2: Quick 5-Second Review Before Saving</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Month (YYYY-MM)</label>
                  <input value={draft.month} onChange={(e) => setDraft({ ...draft, month: e.target.value })} className="w-full portal-input" />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Electricity Units (kWh)</label>
                  <input type="number" value={draft.kwh} onChange={(e) => setDraft({ ...draft, kwh: Number(e.target.value) })} className="w-full portal-input tabular-nums" />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#17324d] mb-1">
                    <TermTip label="Highest Spike (Max Demand kVA)" tip="Max Demand is the highest power spike recorded in the month. Exceeding sanctioned load causes extra charges." />
                  </label>
                  <input type="number" value={draft.maxDemandKva} onChange={(e) => setDraft({ ...draft, maxDemandKva: Number(e.target.value) })} className="w-full portal-input tabular-nums" />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#17324d] mb-1">
                    <TermTip label="Power Efficiency (PF)" tip="Power Factor (PF) measures how efficiently electricity is used. Keeping PF at 0.90 or higher avoids monthly EB penalties." />
                  </label>
                  <input type="number" step="0.01" value={draft.powerFactor} onChange={(e) => setDraft({ ...draft, powerFactor: Number(e.target.value) })} className="w-full portal-input tabular-nums" />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Total Bill Amount (₹)</label>
                  <input type="number" value={draft.amountInr} onChange={(e) => setDraft({ ...draft, amountInr: Number(e.target.value) })} className="w-full portal-input tabular-nums" />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#17324d] mb-1">EB Penalty / Fine (₹)</label>
                  <input type="number" value={draft.penaltyInr} onChange={(e) => setDraft({ ...draft, penaltyInr: Number(e.target.value) })} className="w-full portal-input tabular-nums" />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Diesel Bought (Liters)</label>
                  <input type="number" value={draft.dieselLiters} onChange={(e) => setDraft({ ...draft, dieselLiters: Number(e.target.value) })} className="w-full portal-input tabular-nums" />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Water Tankers (12kL)</label>
                  <input type="number" value={draft.tankerLoads} onChange={(e) => setDraft({ ...draft, tankerLoads: Number(e.target.value) })} className="w-full portal-input tabular-nums" />
                </div>
              </div>

              {/* Optional Exact Bill Line Items & Campus Water/Waste Totals (Fixes 2.2, 2.3, 2.4) */}
              <div className="pt-4 border-t border-[#d5dce3] space-y-4">
                <div className="text-[13px] font-bold text-[#47596b]">
                  Optional: Exact EB Split &amp; Campus-Wide Water / Waste Totals
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Exact Energy Charge (₹)</label>
                    <input
                      type="number"
                      placeholder="Leave blank to estimate"
                      value={draft.manualEnergyInr}
                      onChange={(e) => setDraft({ ...draft, manualEnergyInr: e.target.value })}
                      className="w-full portal-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Exact Fixed / Demand (₹)</label>
                    <input
                      type="number"
                      placeholder="Leave blank to estimate"
                      value={draft.manualFixedInr}
                      onChange={(e) => setDraft({ ...draft, manualFixedInr: e.target.value })}
                      className="w-full portal-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Total Campus Water (kL)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="Optional main water meter"
                      value={draft.totalWaterKl}
                      onChange={(e) => setDraft({ ...draft, totalWaterKl: e.target.value })}
                      className="w-full portal-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Total Campus Waste (kg)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="Optional total waste log"
                      value={draft.totalWasteKg}
                      onChange={(e) => setDraft({ ...draft, totalWasteKg: e.target.value })}
                      className="w-full portal-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Solar Generated (kWh)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="Optional rooftop solar"
                      value={draft.solarKwh}
                      onChange={(e) => setDraft({ ...draft, solarKwh: e.target.value })}
                      className="w-full portal-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold text-[#17324d] mb-1">
                      DG Run Hours {draft.dieselLiters > 0 && Number(draft.dgHours) > 0 ? `(${(draft.dieselLiters / Number(draft.dgHours)).toFixed(1)} L/hr)` : ''}
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="For L/run-hour check"
                      value={draft.dgHours}
                      onChange={(e) => setDraft({ ...draft, dgHours: e.target.value })}
                      className="w-full portal-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold text-[#17324d] mb-1">
                  Rainwater / STP Recycled (kL) <span className="font-normal text-[#47596b]">(for tanker displacement %)</span>
                </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="Optional harvested/STP"
                      value={draft.rainwaterStpKl}
                      onChange={(e) => setDraft({ ...draft, rainwaterStpKl: e.target.value })}
                      className="w-full portal-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Waste Disposal Route</label>
                    <select
                      value={draft.wasteDisposalRoute}
                      onChange={(e) => setDraft({ ...draft, wasteDisposalRoute: e.target.value })}
                      className="w-full portal-input"
                    >
                      <option value="">Not specified</option>
                      <option value="Composted">Composted</option>
                      <option value="Recycled">Recycled</option>
                      <option value="Municipal">Municipal</option>
                      <option value="Incineration">Incineration</option>
                      <option value="Mixed / Unconfirmed">Mixed / Unconfirmed</option>
                    </select>
                  </div>
                </div>
                <div className="pt-2 flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[240px]">
                    <label className="block text-[13px] font-semibold text-[#17324d] mb-1">
                      Primary Proof Reference (Bill Scan, Tanker Receipt, or Weighment Slip)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. TANGEDCO_Dec.pdf, Tanker_Receipt_04.jpg, Weighslip_12.pdf"
                      value={draft.evidenceRef}
                      onChange={(e) => setDraft({ ...draft, evidenceRef: e.target.value })}
                      className="w-full portal-input"
                    />
                  </div>
                  <label className="portal-btn-secondary cursor-pointer inline-flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    Attach Scan / Receipt
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.csv"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setScanFileName(f.name);
                          setDraft({ ...draft, evidenceRef: draft.evidenceRef ? `${draft.evidenceRef} · ${f.name}` : f.name });
                          showToast(`Attached primary proof file "${f.name}".`);
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button type="submit" className="portal-btn-primary">
                  Confirm &amp; Save Bill
                </button>
                <button type="button" onClick={() => setDraft(null)} className="portal-btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {tab === 'EXCEL' && (
        <section className="card-surface p-5 space-y-5">
          <h2 className="portal-section-title flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#17324d] text-white text-[12px] font-bold">2</span>
            Or Upload Excel (.xlsx / .xls) or CSV
          </h2>
          <div className="p-5 rounded-[2px] border border-dashed border-[#b8c5d1] bg-[#f8fafb] flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[15px] font-bold text-[#17324d]">Step 1: Choose an Excel (.xlsx / .xls) or CSV file</div>
              <div className="text-[14px] text-[#47596b] mt-0.5">{excelFileName ? `Selected: ${excelFileName}` : 'Upload your real college Excel workbook directly.'}</div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <label className="portal-btn-primary cursor-pointer inline-flex items-center gap-2">
                <Upload className="w-4 h-4" />
                Choose Excel / CSV File
                <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={handleExcelUpload} className="hidden" />
              </label>
              <button type="button" onClick={downloadSampleXlsx} className="portal-btn-secondary inline-flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4" />
                Sample Excel (.xlsx)
              </button>
            </div>
          </div>

          {excelSheets.length > 1 && (
            <div className="flex items-center gap-3 text-[14px]">
              <span className="font-semibold text-[#17324d]">Pick tab:</span>
              <select
                value={excelSheet}
                onChange={(e) => {
                  const name = e.target.value;
                  setExcelSheet(name);
                  if (excelWorkbook) {
                    const csv = XLSX.utils.sheet_to_csv(excelWorkbook.Sheets[name], { blankrows: false }).trim();
                    setRawText(csv);
                    runExcelCheck(csv);
                  }
                }}
                className="portal-input font-semibold"
              >
                {excelSheets.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          {matchedCols && (
            <div className="p-3 rounded-[2px] bg-[#eaf5f0] border border-[#b9dccb] text-[14px] text-[#0c5c42]">
              <strong>Smart Column Match:</strong> {matchedCols}
            </div>
          )}

          <label className="flex items-center gap-2.5 text-[14px] text-[#14222f] cursor-pointer">
            <input
              type="checkbox"
              checked={autoCreateRooms}
              onChange={(e) => {
                setAutoCreateRooms(e.target.checked);
                if (rawText.trim()) runExcelCheck(rawText, e.target.checked);
              }}
            />
            <span><strong>Auto-create missing rooms</strong> from this Excel file instead of rejecting new room names.</span>
          </label>

          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Building,Month,EB Units,Water (kL),Wet Waste,Dry Waste"
            className="w-full portal-input font-mono text-[13px]"
          />

          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={() => runExcelCheck(rawText)} className="portal-btn-primary">
              Step 2: Check Rows for Mistakes
            </button>
            {previewRows && previewRows.some((r) => !r.err) && (
              <button type="button" onClick={saveCleanExcelRows} className="portal-btn-primary">
                Step 3: Save {previewRows.filter((r) => !r.err).length} Clean Rows
              </button>
            )}
          </div>

          {previewRows && (
            <div className="overflow-x-auto border border-[#d5dce3] rounded-[2px]">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Room</th>
                    <th>Month</th>
                    <th>Power</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {previewRows.map((r) => (
                    <tr key={r.row} className={r.err ? 'bg-[#fdf2f2]' : ''}>
                      <td>{r.row}</td>
                      <td className="font-semibold text-[#14222f]">{r.zone}</td>
                      <td>{r.month}</td>
                      <td>{r.kwh}</td>
                      <td className={`font-semibold ${r.err ? 'text-[#a3342a]' : 'text-[#0c5c42]'}`}>{r.err || 'Clean — Ready to save'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'HISTORY' && (
        <section className="card-surface p-5 space-y-4">
          <h2 className="portal-section-title flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#17324d] text-white text-[12px] font-bold">3</span>
            View Saved Bills
          </h2>
          {sortedBills.length === 0 ? (
            <div className="p-6 rounded-[2px] border border-dashed border-[#b8c5d1] bg-[#f3f5f7] text-center space-y-2.5">
              <div className="text-[15px] font-bold text-[#17324d]">No bills yet.</div>
              <p className="text-[14px] text-[#47596b]">Enter a monthly bill or upload an Excel sheet to see anomalies.</p>
              <button type="button" onClick={() => setTab('SCAN')} className="portal-btn-primary">
                Add first bill →
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#d5dce3] rounded-[2px]">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Units</th>
                    <th>Peak (kVA)</th>
                    <th>PF</th>
                    <th>EB Fine</th>
                    <th>Amount</th>
                    <th>Solar / DG / STP / Waste Route</th>
                    <th>Primary Proof &amp; Trail</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {sortedBills.map((b) => (
                    <tr key={b.id} className={b.penaltyInr > 0 ? 'bg-[#fdf2f2]' : ''}>
                      <td className="font-semibold text-[#14222f] whitespace-nowrap">
                        {b.month}
                        {b.isEdited && (
                          <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded-[2px] bg-[#fdf6e7] text-[#8a5a0a] border border-[#e5c98a] text-[12px] font-semibold">
                            ✏ Edited
                          </span>
                        )}
                      </td>
                      <td>{b.kwh.toLocaleString('en-IN')}</td>
                      <td>{b.maxDemandKva}</td>
                      <td className={`font-semibold ${b.powerFactor < 0.9 ? 'text-[#a3342a]' : 'text-[#0c5c42]'}`}>{b.powerFactor}</td>
                      <td className="font-semibold text-[#a3342a]">{fmtInr(b.penaltyInr)}</td>
                      <td className="font-semibold text-[#14222f]">{fmtInr(b.amountInr)}</td>
                      <td className="text-[13px] text-[#47596b] space-y-0.5">
                        {b.solarKwh > 0 && <div>Solar: <strong className="text-[#14222f]">{b.solarKwh} kWh</strong></div>}
                        {b.dgHours && b.dgHours > 0 ? (
                          <div>DG: {b.dieselLiters} L / {b.dgHours} hr ({(b.dieselLiters / b.dgHours).toFixed(1)} L/hr)</div>
                        ) : null}
                        {b.rainwaterStpKl ? <div>STP/Rainwater: {b.rainwaterStpKl} kL</div> : null}
                        {b.wasteDisposalRoute ? <div>Waste route: <strong className="text-[#14222f]">{b.wasteDisposalRoute}</strong></div> : null}
                      </td>
                      <td className="text-[13px] text-[#47596b] space-y-0.5">
                        {(b.evidenceRef || b.fileName) && (
                          <div className="font-medium text-[#17324d]">📎 {b.evidenceRef || b.fileName}</div>
                        )}
                        <div>{b.updatedAt ? `Last edited: ${b.updatedAt}` : b.createdAt ? `Saved: ${b.createdAt}` : 'Recorded'}</div>
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => deleteBill(b.id, b.month)}
                          title={`Delete saved bill for ${b.month}`}
                          aria-label={`Delete saved bill for ${b.month}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-[#e3b8b4] bg-[#fdf2f2] text-[#a3342a] hover:bg-[#fae2e0] text-[12px] font-semibold"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
