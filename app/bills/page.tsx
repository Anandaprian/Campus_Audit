'use client';

import React, { useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import * as XLSX from 'xlsx';
import { GuideBanner } from '@/components/GuideBanner';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { extractBillFieldsFromText, fmtInr, getAllRooms } from '@/lib/catalog';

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
    dieselLiters: number;
    tankerLoads: number;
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
    return <div className="p-6 text-sm text-slate-500">Loading bills &amp; Excel upload...</div>;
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
      setDraft(extracted);
      setScanStatus(
        extracted.foundCount > 0
          ? `Auto-read ${extracted.foundCount} fields from file. Please verify below.`
          : 'File attached — confirm or type the key numbers below.'
      );
      showToast(`Loaded "${file.name}" into the 5-second review box.`);
    };
    reader.readAsText(file);
  }

  function saveBill(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    updateWorkspace((prev) => {
      const record = {
        id: 'bill_' + Date.now(),
        type: 'ELECTRICITY',
        solarKwh: 0,
        source: 'SCANNED BILL',
        fileName: scanFileName || 'Manual Entry',
        ...draft,
      };
      const idx = prev.bills.findIndex((b) => b.month === record.month);
      if (idx !== -1) prev.bills[idx] = record;
      else prev.bills.push(record);
      return prev;
    });
    showToast(`Saved bill for ${draft.month}!`);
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
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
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
    const mMap: Record<string, number> = { jan:1, january:1, feb:2, february:2, mar:3, march:3, apr:4, april:4, may:5, jun:6, june:6, jul:7, july:7, aug:8, august:8, sep:9, sept:9, september:9, oct:10, october:10, nov:11, november:11, dec:12, december:12 };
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
      for (const k of keys) { const i = norm.findIndex((h) => h === k); if (i !== -1) return i; }
      for (const k of keys) { const i = norm.findIndex((h) => h.includes(k)); if (i !== -1) return i; }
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
        });
      });
      return prev;
    });
    setPreviewRows(null);
    showToast(`Saved ${clean.length} clean rows${createdCount ? ` and auto-created ${createdCount} room(s)` : ''}!`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-1">
            Home Overview / <span className="text-slate-800 font-semibold">Bills &amp; Excel Upload</span>
          </nav>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Bills &amp; Excel Upload</h1>
          <p className="text-sm text-slate-600">
            Scan monthly Electricity Board bills, log diesel or water tankers, or upload existing Excel (.xlsx) audit sheets directly.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 text-xs font-semibold">
          <button type="button" onClick={() => setTab('SCAN')} className={`px-3 py-1.5 rounded-md ${tab === 'SCAN' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
            1. Bill Scanner
          </button>
          <button type="button" onClick={() => setTab('EXCEL')} className={`px-3 py-1.5 rounded-md ${tab === 'EXCEL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
            2. Excel / CSV Upload
          </button>
          <button type="button" onClick={() => setTab('HISTORY')} className={`px-3 py-1.5 rounded-md ${tab === 'HISTORY' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
            3. Saved Bills ({sortedBills.length})
          </button>
        </div>
      </div>

      <GuideBanner text="Upload a real monthly Electricity Board bill (PDF, Photo, or Text) to pull units, peak load, and hidden Power Factor fines — or use Excel / CSV Upload to import your college's .xlsx spreadsheet directly." />

      {tab === 'SCAN' && (
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">Scan Monthly Electricity, Diesel &amp; Water Bill</h2>
          <div className="p-5 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-slate-900">Step 1: Upload your bill file (PDF, JPG, PNG, or TXT)</div>
              <div className="text-xs text-slate-600">
                {scanFileName ? `${scanFileName} — ${scanStatus}` : 'We read the bill text automatically and open a 5-second edit box to verify every number.'}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
                <Upload className="w-3.5 h-3.5" />
                Choose Bill File
                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={handleBillUpload} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setScanFileName('Manual Entry');
                  setDraft({
                    month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
                    kwh: 0, maxDemandKva: 0, powerFactor: 0.95, penaltyInr: 0, amountInr: 0, dieselLiters: 0, tankerLoads: 0,
                  });
                }}
                className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                Type Bill Manually
              </button>
              {mode === 'DEMO' && (
                <button
                  type="button"
                  onClick={() => {
                    setScanFileName('TANGEDCO_HT_Jan_2027.pdf');
                    setScanStatus('Auto-read 5 fields from sample TANGEDCO bill.');
                    setDraft({ month: '2027-01', kwh: 5620, maxDemandKva: 410, powerFactor: 0.88, penaltyInr: 14200, amountInr: 61970, dieselLiters: 95, tankerLoads: 4 });
                  }}
                  className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold"
                >
                  Load Sample TANGEDCO Bill
                </button>
              )}
            </div>
          </div>

          {draft && (
            <form onSubmit={saveBill} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4 text-xs">
              <div className="font-bold text-sm text-slate-900">Step 2: Quick 5-Second Review Before Saving</div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Month (YYYY-MM)</label>
                  <input value={draft.month} onChange={(e) => setDraft({ ...draft, month: e.target.value })} className="w-full border rounded-lg px-2.5 py-1.5 bg-white" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Electricity Units (kWh)</label>
                  <input type="number" value={draft.kwh} onChange={(e) => setDraft({ ...draft, kwh: Number(e.target.value) })} className="w-full border rounded-lg px-2.5 py-1.5 bg-white tabular-nums" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Peak Demand (kVA)</label>
                  <input type="number" value={draft.maxDemandKva} onChange={(e) => setDraft({ ...draft, maxDemandKva: Number(e.target.value) })} className="w-full border rounded-lg px-2.5 py-1.5 bg-white tabular-nums" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Power Efficiency (PF)</label>
                  <input type="number" step="0.01" value={draft.powerFactor} onChange={(e) => setDraft({ ...draft, powerFactor: Number(e.target.value) })} className="w-full border rounded-lg px-2.5 py-1.5 bg-white tabular-nums" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Total Bill Amount (₹)</label>
                  <input type="number" value={draft.amountInr} onChange={(e) => setDraft({ ...draft, amountInr: Number(e.target.value) })} className="w-full border rounded-lg px-2.5 py-1.5 bg-white tabular-nums" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">EB Penalty / Fine (₹)</label>
                  <input type="number" value={draft.penaltyInr} onChange={(e) => setDraft({ ...draft, penaltyInr: Number(e.target.value) })} className="w-full border rounded-lg px-2.5 py-1.5 bg-white tabular-nums" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Diesel Bought (Liters)</label>
                  <input type="number" value={draft.dieselLiters} onChange={(e) => setDraft({ ...draft, dieselLiters: Number(e.target.value) })} className="w-full border rounded-lg px-2.5 py-1.5 bg-white tabular-nums" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Water Tankers (12kL)</label>
                  <input type="number" value={draft.tankerLoads} onChange={(e) => setDraft({ ...draft, tankerLoads: Number(e.target.value) })} className="w-full border rounded-lg px-2.5 py-1.5 bg-white tabular-nums" />
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">Confirm &amp; Save Bill</button>
                <button type="button" onClick={() => setDraft(null)} className="px-3 py-2 rounded-lg bg-white border border-slate-300 font-semibold">Cancel</button>
              </div>
            </form>
          )}
        </section>
      )}

      {tab === 'EXCEL' && (
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">Upload Past Excel (.xlsx / .xls) or CSV Records</h2>
          <div className="p-4 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-slate-900">Step 1: Choose an Excel (.xlsx / .xls) or CSV file</div>
              <div className="text-xs text-slate-600">{excelFileName ? `Selected: ${excelFileName}` : 'Upload your real college Excel workbook directly.'}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">
                <Upload className="w-3.5 h-3.5" />
                Choose Excel / CSV File
                <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={handleExcelUpload} className="hidden" />
              </label>
              <button type="button" onClick={downloadSampleXlsx} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold">
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Sample Excel (.xlsx)
              </button>
            </div>
          </div>

          {excelSheets.length > 1 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold">Pick tab:</span>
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
                className="border rounded px-2 py-1 bg-white font-semibold"
              >
                {excelSheets.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          )}

          {matchedCols && <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900"><strong>Smart Column Match:</strong> {matchedCols}</div>}

          <label className="flex items-center gap-2 text-xs text-slate-700">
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
            className="w-full border border-slate-300 rounded-lg p-2.5 text-xs font-mono"
          />

          <div className="flex gap-2">
            <button type="button" onClick={() => runExcelCheck(rawText)} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">
              Step 2: Check Rows for Mistakes
            </button>
            {previewRows && previewRows.some((r) => !r.err) && (
              <button type="button" onClick={saveCleanExcelRows} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                Step 3: Save {previewRows.filter((r) => !r.err).length} Clean Rows
              </button>
            )}
          </div>

          {previewRows && (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b"><tr><th className="p-2">Row</th><th className="p-2">Room</th><th className="p-2">Month</th><th className="p-2">Power</th><th className="p-2">Status</th></tr></thead>
                <tbody className="divide-y tabular-nums">
                  {previewRows.map((r) => (
                    <tr key={r.row} className={r.err ? 'bg-red-50' : ''}>
                      <td className="p-2">{r.row}</td>
                      <td className="p-2 font-semibold">{r.zone}</td>
                      <td className="p-2">{r.month}</td>
                      <td className="p-2">{r.kwh}</td>
                      <td className={`p-2 font-semibold ${r.err ? 'text-red-700' : 'text-emerald-700'}`}>{r.err || 'Clean — Ready to save'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'HISTORY' && (
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-slate-900">Saved Monthly Bills</h2>
          {sortedBills.length === 0 ? (
            <p className="text-xs text-slate-500">No bills saved yet.</p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b">
                  <tr><th className="p-2.5">Month</th><th className="p-2.5">Units</th><th className="p-2.5">Peak (kVA)</th><th className="p-2.5">PF</th><th className="p-2.5">EB Fine</th><th className="p-2.5">Amount</th></tr>
                </thead>
                <tbody className="divide-y tabular-nums">
                  {sortedBills.map((b) => (
                    <tr key={b.id} className={b.penaltyInr > 0 ? 'bg-red-50/50' : ''}>
                      <td className="p-2.5 font-semibold">{b.month}</td>
                      <td className="p-2.5">{b.kwh.toLocaleString('en-IN')}</td>
                      <td className="p-2.5">{b.maxDemandKva}</td>
                      <td className={`p-2.5 font-semibold ${b.powerFactor < 0.9 ? 'text-red-700' : 'text-emerald-700'}`}>{b.powerFactor}</td>
                      <td className="p-2.5 font-semibold text-red-700">{fmtInr(b.penaltyInr)}</td>
                      <td className="p-2.5 font-semibold">{fmtInr(b.amountInr)}</td>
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
