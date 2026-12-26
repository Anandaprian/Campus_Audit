'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowRight, BarChart3, CheckCircle2, Plus, ScanLine } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GuideBanner } from '@/components/GuideBanner';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { detectWasteFindings, fmtInr, getCampusSummary, WasteFinding } from '@/lib/catalog';

export default function HomeOverviewPage() {
  const router = useRouter();
  const { mode, workspace, loading, switchMode, updateWorkspace, showToast } = useWorkspace();
  const [resource, setResource] = useState<'ELECTRICITY' | 'WATER' | 'WASTE'>('ELECTRICITY');
  const [normMode, setNormMode] = useState<'TOTAL' | 'PER_PERSON' | 'PER_SQM'>('TOTAL');
  const [collegeName, setCollegeName] = useState('');
  const [collegeCity, setCollegeCity] = useState('');
  const [tariff, setTariff] = useState(8.5);
  const [loadKva, setLoadKva] = useState(500);
  const [diesel, setDiesel] = useState(94);

  const summary = useMemo(() => (workspace ? getCampusSummary(workspace) : null), [workspace]);
  const findings = useMemo(
    () => (workspace && summary ? detectWasteFindings(workspace, summary) : []),
    [workspace, summary]
  );

  const unitSuffix = useMemo(() => {
    const base = resource === 'ELECTRICITY' ? 'kWh' : resource === 'WATER' ? 'kL' : 'kg';
    if (normMode === 'PER_PERSON') return `${base} / person`;
    if (normMode === 'PER_SQM') return `${base} / m²`;
    return base;
  }, [resource, normMode]);

  const chartData = useMemo(() => {
    if (!workspace || !summary) return [];
    const monthMap = new Map<
      string,
      {
        month: string;
        elecActual: number;
        elecExpected: number;
        waterActual: number;
        waterExpected: number;
        wasteActual: number;
        wasteExpected: number;
      }
    >();
    summary.sortedBills.forEach((b) => {
      monthMap.set(b.month, {
        month: b.month,
        elecActual: Number(b.kwh || 0),
        elecExpected: summary.expectedElecKwh || Math.round(Number(b.kwh || 0) * 0.95),
        waterActual: Number(b.tankerLoads || 0) * 12,
        waterExpected: summary.expectedWaterKl || 50,
        wasteActual: 0,
        wasteExpected: summary.expectedWasteKg || 100,
      });
    });
    workspace.monthlyLogs.forEach((l) => {
      const row = monthMap.get(l.month) || {
        month: l.month,
        elecActual: 0,
        elecExpected: summary.expectedElecKwh || 1000,
        waterActual: 0,
        waterExpected: summary.expectedWaterKl || 50,
        wasteActual: 0,
        wasteExpected: summary.expectedWasteKg || 100,
      };
      if (row.elecActual === 0 && l.elecKwh) row.elecActual += Number(l.elecKwh || 0);
      row.waterActual += Number(l.waterKl || 0);
      row.wasteActual += Number(l.wasteWetKg || 0) + Number(l.wasteDryKg || 0);
      monthMap.set(l.month, row);
    });

    const divisor =
      normMode === 'PER_PERSON'
        ? Math.max(summary.totalPeople, 1)
        : normMode === 'PER_SQM'
          ? Math.max(summary.totalArea, 1)
          : 1;

    const roundVal = (v: number) => (divisor === 1 ? Math.round(v) : Math.round((v / divisor) * 100) / 100);

    return Array.from(monthMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((r) => {
        const rawActual = resource === 'ELECTRICITY' ? r.elecActual : resource === 'WATER' ? r.waterActual : r.wasteActual;
        const rawExpected =
          resource === 'ELECTRICITY' ? r.elecExpected : resource === 'WATER' ? r.waterExpected : r.wasteExpected;
        return {
          month: r.month,
          actual: roundVal(rawActual),
          expected: roundVal(rawExpected),
          isSpike: rawExpected > 0 && rawActual > rawExpected * 1.12,
        };
      });
  }, [workspace, summary, resource, normMode]);

  if (loading || !workspace || !summary) {
    return <div className="p-6 text-sm text-slate-500">Loading your campus workspace...</div>;
  }

  const isFreshReal = mode === 'REAL' && summary.roomCount === 0 && summary.sortedBills.length === 0;
  const baseColor = resource === 'ELECTRICITY' ? '#059669' : resource === 'WATER' ? '#0284c7' : '#d97706';

  function handleSaveCollege(e: React.FormEvent) {
    e.preventDefault();
    if (!collegeName.trim()) return;
    updateWorkspace((prev) => {
      prev.college.name = collegeName.trim();
      prev.college.city = collegeCity.trim();
      prev.college.tariffPerKwh = Number(tariff) || 8.5;
      prev.college.sanctionedLoadKva = Number(loadKva) || 500;
      prev.college.dieselRatePerLiter = Number(diesel) || 94;
      prev.college.setupCompleted = true;
      return prev;
    });
    showToast(`Saved profile for ${collegeName.trim()}!`);
  }

  function handleAssignFix(f: WasteFinding) {
    updateWorkspace((prev) => {
      const exists = prev.tasks.some((t) => t.title.toLowerCase() === f.suggestedTask.toLowerCase());
      if (!exists) {
        prev.tasks.unshift({
          id: Date.now(),
          roomName: f.where.split(' (')[0],
          resource: f.resource,
          unit: f.unit,
          title: f.suggestedTask,
          owner: f.resource === 'WATER' ? 'Campus Plumber' : 'Campus Electrician',
          status: 'OPEN',
          beforeValue: f.beforeValue,
          afterValue: null,
          monthlySavingsInr: f.estSavingsInr,
          assumptions: f.assumptions,
          proofNote: '',
          signedBy: '',
        });
      }
      return prev;
    });
    showToast('Added repair task with Before reading & audit assumptions!');
    router.push('/tasks');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Home Overview</h1>
          <p className="text-sm text-slate-600">
            Track real power, water, and waste usage normalized by people or floor area, spot where waste happened, and prove before-and-after savings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/rooms"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Building / Room
          </Link>
          <Link
            href="/bills"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 transition"
          >
            <ScanLine className="w-3.5 h-3.5" />
            Scan Bill / Upload Excel
          </Link>
        </div>
      </div>

      <GuideBanner text='Start here! In Real Campus Mode, everything begins at 0 until you add your college details, buildings/rooms/appliances, and monthly bills. Want to explore filled sample data first? Click "Try Demo Mode" in the top right.' />

      {isFreshReal && (
        <section className="card-surface rounded-xl p-6 space-y-5 border-emerald-200/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 mb-1">
                REAL CAMPUS SETUP · STARTS AT 0
              </span>
              <h2 className="text-lg font-bold text-slate-900">Set up your college in 3 quick steps</h2>
              <p className="text-xs text-slate-600">Your entries save directly into SQLite on your server.</p>
            </div>
            <button
              type="button"
              onClick={() => switchMode('DEMO')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100"
            >
              Or Explore Demo Mode First →
            </button>
          </div>

          <form
            onSubmit={handleSaveCollege}
            className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs"
          >
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Step 1: College / Institute Name</label>
              <input
                type="text"
                required
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                placeholder="e.g. Government Engineering College"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">City / Town</label>
              <input
                type="text"
                value={collegeCity}
                onChange={(e) => setCollegeCity(e.target.value)}
                placeholder="e.g. Puducherry"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Electricity Rate (₹ / unit)</label>
              <input
                type="number"
                step="0.1"
                value={tariff}
                onChange={(e) => setTariff(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sanctioned Load (kVA)</label>
              <input
                type="number"
                value={loadKva}
                onChange={(e) => setLoadKva(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Diesel Price (₹ / Liter)</label>
              <input
                type="number"
                step="0.5"
                value={diesel}
                onChange={(e) => setDiesel(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white tabular-nums"
              />
            </div>
            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0b1220] hover:bg-slate-800 text-white font-semibold"
              >
                Save College Profile
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Link
              href="/rooms"
              className="p-4 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition"
            >
              <div className="text-xs font-bold text-emerald-700">Step 2</div>
              <div className="text-sm font-bold text-slate-900">Build Buildings, Floors &amp; Rooms →</div>
              <p className="text-xs text-slate-600 mt-1">
                Add real rooms, pick appliances, and choose how frequently they run from ready-made templates.
              </p>
            </Link>
            <Link
              href="/bills"
              className="p-4 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition"
            >
              <div className="text-xs font-bold text-blue-700">Step 3</div>
              <div className="text-sm font-bold text-slate-900">Scan a Monthly Bill or Upload Excel →</div>
              <p className="text-xs text-slate-600 mt-1">
                Upload a real Electricity Board bill or .xlsx spreadsheet to compare actual bills against expected usage.
              </p>
            </Link>
          </div>
        </section>
      )}

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="card-surface rounded-xl p-4 space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Latest Monthly Bill Spend</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">{fmtInr(summary.latestSpend)}</div>
          <div className="text-xs text-slate-600">
            {summary.latestBill
              ? `Month ${summary.latestBill.month} · ${summary.latestBill.kwh.toLocaleString('en-IN')} units`
              : 'No bills scanned yet'}
          </div>
        </article>
        <article
          className={`card-surface rounded-xl p-4 space-y-1.5 ${summary.totalPenalties > 0 ? 'border-red-200 bg-red-50/20' : ''}`}
        >
          <div
            className={`text-[11px] font-bold uppercase tracking-wider ${summary.totalPenalties > 0 ? 'text-red-700' : 'text-slate-500'}`}
          >
            Avoidable EB Fines Found
          </div>
          <div className={`text-2xl font-bold tabular-nums ${summary.totalPenalties > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {fmtInr(summary.totalPenalties)}
          </div>
          <div className="text-xs text-slate-600">
            {summary.totalPenalties > 0 ? 'Low power efficiency (PF < 0.90) — fixable' : 'No EB fines recorded yet'}
          </div>
        </article>
        <article className="card-surface rounded-xl p-4 space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Expected Monthly Load</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {summary.expectedElecKwh.toLocaleString('en-IN')} <span className="text-sm font-semibold text-slate-500">kWh</span>
          </div>
          <div className="text-xs text-slate-600">
            {summary.roomCount} rooms · {summary.totalPeople} people · {summary.totalArea} m²
          </div>
        </article>
        <article className="card-surface rounded-xl p-4 space-y-1.5 border-emerald-200/80 bg-emerald-50/20">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Verified Monthly Savings</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums">
            {fmtInr(summary.verifiedSavings)}
            <span className="text-sm font-semibold">/mo</span>
          </div>
          <div className="text-xs text-slate-600">{summary.openTasksCount} open repair job(s) remaining</div>
        </article>
      </section>

      {/* Where Extra Usage Happened & Why Diagnosis Panel */}
      <section className="card-surface rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Where Extra Usage Happened &amp; Why</h2>
            <p className="text-xs text-slate-600">
              Automatically compares actual room/meter logs against your appliance schedules, occupancy norms, and EB Power Factor rules.
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
              findings.length > 0 ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            {findings.length > 0 ? `${findings.length} Issue(s) Detected` : 'No Spikes Detected'}
          </span>
        </div>

        {findings.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {findings.map((f) => (
              <article
                key={f.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                        f.severity === 'HIGH'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      <AlertTriangle className="w-3 h-3" />
                      {f.resource}
                    </span>
                    <span className="text-[11px] font-bold text-red-700 tabular-nums">{f.extraLabel.split(' · ')[0]}</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">{f.where}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{f.reason}</p>
                </div>
                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                    Save ~{fmtInr(f.estSavingsInr)}/mo
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAssignFix(f)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0b1220] hover:bg-slate-800 text-white text-[11px] font-semibold transition"
                  >
                    Assign Fix
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-emerald-50/50 border border-emerald-200/70 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {summary.roomCount === 0
                ? 'Add rooms and upload monthly bills or Excel logs to automatically pinpoint where extra power or water is going.'
                : 'All recorded rooms and bills are currently within normal appliance and occupancy targets.'}
            </span>
          </div>
        )}
      </section>

      {/* Chart Section with Normalization Toggle */}
      <section className="card-surface rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Monthly Usage vs. Normal Expected Target{' '}
              <span className="text-xs font-semibold text-slate-500">({unitSuffix})</span>
            </h2>
            <p className="text-xs text-slate-600">
              Gray backdrop = expected target. Colored bar = actual usage (turns <strong className="text-red-600">red</strong> when usage spikes &gt;12% above target).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Normalization 3-way toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 text-xs font-semibold">
              {(
                [
                  { id: 'TOTAL', label: 'Total' },
                  { id: 'PER_PERSON', label: 'Per Person' },
                  { id: 'PER_SQM', label: 'Per m²' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setNormMode(opt.id)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    normMode === opt.id ? 'bg-[#0b1220] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {/* Resource switcher */}
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 text-xs font-semibold">
              {(['ELECTRICITY', 'WATER', 'WASTE'] as const).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => setResource(res)}
                  className={`px-3 py-1 rounded-md transition ${
                    resource === res ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {res === 'ELECTRICITY' ? 'Electricity' : res === 'WATER' ? 'Water' : 'Waste'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {chartData.length > 0 ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} barGap={-28}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="expected"
                  name={`Normal Target (${unitSuffix})`}
                  fill="#cbd5e1"
                  fillOpacity={0.5}
                  barSize={42}
                  radius={[6, 6, 0, 0]}
                />
                <Bar dataKey="actual" name={`Actual Usage (${unitSuffix})`} barSize={26} radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.isSpike ? '#dc2626' : baseColor} />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Actual Trend"
                  stroke="#0b1220"
                  strokeWidth={2.5}
                  dot={{ r: 5, fill: '#ffffff', stroke: '#0b1220', strokeWidth: 2.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-52 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center p-6 space-y-2">
            <BarChart3 className="w-8 h-8 text-slate-400" />
            <div className="text-sm font-semibold text-slate-800">No monthly bills or Excel rows uploaded yet</div>
            <Link href="/bills" className="px-3.5 py-1.5 rounded-lg bg-[#0b1220] text-white text-xs font-semibold">
              Go to Bills &amp; Excel Upload
            </Link>
          </div>
        )}
      </section>

      {/* Rooms Summary with Normalized Intensity Columns */}
      <section className="card-surface rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Your Buildings &amp; Rooms (Normalized Intensity)</h2>
            <p className="text-xs text-slate-600">
              {summary.buildingCount} buildings · {summary.floorCount} floors · {summary.roomCount} rooms · {summary.connectedKw} kW connected load
            </p>
          </div>
          <Link href="/rooms" className="text-xs font-semibold text-emerald-700 hover:underline">
            Manage Rooms &amp; Appliances →
          </Link>
        </div>
        {summary.rooms.length > 0 ? (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-2.5">Building &amp; Floor</th>
                  <th className="p-2.5">Room</th>
                  <th className="p-2.5">People / Area</th>
                  <th className="p-2.5">Expected Power</th>
                  <th className="p-2.5">Per Person</th>
                  <th className="p-2.5">Per m²</th>
                  <th className="p-2.5">Est. Cost / Mo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {summary.rooms.map(({ building, floor, room, stats }) => (
                  <tr key={room.id} className="hover:bg-slate-50/70">
                    <td className="p-2.5 text-slate-600">
                      {building.name} · {floor.name}
                    </td>
                    <td className="p-2.5 font-semibold text-slate-900">{room.name}</td>
                    <td className="p-2.5 text-slate-600">
                      {room.people} ppl · {room.areaSqm} m²
                    </td>
                    <td className="p-2.5 font-semibold">{stats.kwh.toLocaleString('en-IN')} kWh</td>
                    <td className="p-2.5 font-medium text-slate-700">{stats.kwhPerPerson} kWh/p</td>
                    <td className="p-2.5 font-medium text-slate-700">{stats.kwhPerSqm} kWh/m²</td>
                    <td className="p-2.5 font-semibold text-emerald-700">
                      {fmtInr(stats.kwh * Number(workspace.college.tariffPerKwh || 8.5))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
            No buildings or rooms added yet. Open <strong>Buildings, Floors &amp; Rooms</strong> to craft your real college layout.
          </div>
        )}
      </section>
    </div>
  );
}
