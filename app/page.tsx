'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Droplets,
  EyeOff,
  Plus,
  Recycle,
  ScanLine,
  Trash2,
  Zap,
} from 'lucide-react';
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
import { TermTip } from '@/components/TermTip';
import { useWorkspace } from '@/components/WorkspaceProvider';
import {
  computeTaskMV,
  detectWasteFindings,
  fmtInr,
  getCalendarAdjustment,
  getCampusBaselineForMonth,
  getCampusSummary,
  nowIsoTimestamp,
  splitBillCharges,
  WasteFinding,
} from '@/lib/catalog';

function DemoPill({ isDemo }: { isDemo: boolean }) {
  if (!isDemo) return null;
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300 text-[9px] font-extrabold tracking-wide">
      [DEMO DATA]
    </span>
  );
}

function ProvisionalBadge() {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200 text-[9px] font-bold tracking-tight">
      PROVISIONAL — not included in M&amp;V baselines
    </span>
  );
}

export default function HomeOverviewPage() {
  const router = useRouter();
  const { mode, workspace, loading, switchMode, updateWorkspace, showToast } = useWorkspace();
  const [division, setDivision] = useState<'ELECTRICITY' | 'WATER' | 'WASTE'>('ELECTRICITY');
  const [normMode, setNormMode] = useState<'TOTAL' | 'PER_PERSON' | 'PER_SQM'>('TOTAL');
  // FIX 3: Hide room logs toggle (test total-only fallback without mutating data)
  const [hideRoomLogs, setHideRoomLogs] = useState(false);
  // FIX 7: Expanded state per finding card
  const [expandedFindings, setExpandedFindings] = useState<Record<string, boolean>>({});
  // FIX 11: Step 1 inline profile form toggle
  const [showProfileForm, setShowProfileForm] = useState(true);

  const [collegeName, setCollegeName] = useState('');
  const [collegeCity, setCollegeCity] = useState('');
  const [tariff, setTariff] = useState(8.5);
  const [loadKva, setLoadKva] = useState(500);
  const [diesel, setDiesel] = useState(94);

  // Calendar event quick-add state
  const [calMonth, setCalMonth] = useState('2026-12');
  const [calType, setCalType] = useState<'HOLIDAY' | 'EXAM' | 'EVENT'>('HOLIDAY');
  const [calTitle, setCalTitle] = useState('');
  const [calDays, setCalDays] = useState(3);
  const [calScope, setCalScope] = useState('ALL_CAMPUS');

  const isDemo = mode === 'DEMO';
  const summary = useMemo(() => (workspace ? getCampusSummary(workspace) : null), [workspace]);
  const allFindings = useMemo(
    () => (workspace && summary ? detectWasteFindings(workspace, summary, { ignoreRoomLogs: hideRoomLogs }) : []),
    [workspace, summary, hideRoomLogs]
  );
  const divisionFindings = useMemo(
    () => allFindings.filter((f) => f.resource === division),
    [allFindings, division]
  );

  const unitSuffix = useMemo(() => {
    const base = division === 'ELECTRICITY' ? 'kWh' : division === 'WATER' ? 'kL' : 'kg';
    if (normMode === 'PER_PERSON') return `${base} / person`;
    if (normMode === 'PER_SQM') return `${base} / m²`;
    return base;
  }, [division, normMode]);

  const { chartData, hasUnfrozenChartMonth } = useMemo(() => {
    if (!workspace || !summary) return { chartData: [], hasUnfrozenChartMonth: false };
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
        isFrozen: boolean;
      }
    >();

    const ensureMonth = (month: string) => {
      const existing = monthMap.get(month);
      if (existing) return existing;
      const cal = getCalendarAdjustment(workspace, month);
      const frozen = getCampusBaselineForMonth(workspace, month);
      const row = {
        month,
        elecActual: 0,
        elecExpected: Math.round((frozen.expectedElecKwh || summary.expectedElecKwh || 0) * cal.multiplier),
        waterActual: 0,
        waterExpected: Math.round((frozen.expectedWaterKl || summary.expectedWaterKl || 0) * cal.multiplier * 10) / 10,
        wasteActual: 0,
        wasteExpected: Math.round((frozen.expectedWasteKg || summary.expectedWasteKg || 0) * cal.multiplier),
        isFrozen: frozen.allFrozen,
      };
      monthMap.set(month, row);
      return row;
    };

    summary.sortedBills.forEach((b) => {
      const row = ensureMonth(b.month);
      row.elecActual = Number(b.kwh || 0);
      if (b.totalWaterKl != null && b.totalWaterKl > 0) row.waterActual = Number(b.totalWaterKl);
      else row.waterActual = Number(b.tankerLoads || 0) * 12;
      if (b.totalWasteKg != null && b.totalWasteKg > 0) row.wasteActual = Number(b.totalWasteKg);
    });

    const logWaterByMonth = new Map<string, number>();
    const logWasteByMonth = new Map<string, number>();
    const logElecByMonth = new Map<string, number>();

    if (!hideRoomLogs) {
      workspace.monthlyLogs.forEach((l) => {
        ensureMonth(l.month);
        logElecByMonth.set(l.month, (logElecByMonth.get(l.month) || 0) + Number(l.elecKwh || 0));
        logWaterByMonth.set(l.month, (logWaterByMonth.get(l.month) || 0) + Number(l.waterKl || 0));
        logWasteByMonth.set(
          l.month,
          (logWasteByMonth.get(l.month) || 0) + Number(l.wasteWetKg || 0) + Number(l.wasteDryKg || 0)
        );
      });
    }

    monthMap.forEach((row, m) => {
      if (row.elecActual === 0 && (logElecByMonth.get(m) || 0) > 0) row.elecActual = logElecByMonth.get(m) || 0;
      if ((logWaterByMonth.get(m) || 0) > 0) row.waterActual = logWaterByMonth.get(m) || 0;
      if ((logWasteByMonth.get(m) || 0) > 0) row.wasteActual = logWasteByMonth.get(m) || 0;
    });

    const divisor =
      normMode === 'PER_PERSON'
        ? Math.max(summary.totalPeople, 1)
        : normMode === 'PER_SQM'
          ? Math.max(summary.totalArea, 1)
          : 1;

    const roundVal = (v: number) => (divisor === 1 ? Math.round(v) : Math.round((v / divisor) * 100) / 100);

    const rows = Array.from(monthMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((r) => {
        const rawActual = division === 'ELECTRICITY' ? r.elecActual : division === 'WATER' ? r.waterActual : r.wasteActual;
        const rawExpected =
          division === 'ELECTRICITY' ? r.elecExpected : division === 'WATER' ? r.waterExpected : r.wasteExpected;
        const threshold = division === 'ELECTRICITY' ? 1.12 : 1.15;
        return {
          month: r.month,
          actual: roundVal(rawActual),
          expected: roundVal(rawExpected),
          isSpike: rawExpected > 0 && rawActual > rawExpected * threshold,
          isFrozen: r.isFrozen,
        };
      });

    return {
      chartData: rows,
      hasUnfrozenChartMonth: rows.some((r) => !r.isFrozen) && summary.roomCount > 0,
    };
  }, [workspace, summary, division, normMode, hideRoomLogs]);

  if (loading || !workspace || !summary) {
    return <div className="p-6 text-sm text-slate-500">Loading your campus workspace...</div>;
  }

  // FIX 11: Onboarding 3-step completion flags in Real Campus Mode
  const step1Done = Boolean(workspace.college.name.trim());
  const step2Done = summary.roomCount > 0;
  const step3Done = summary.sortedBills.length > 0 || workspace.monthlyLogs.length > 0;
  const showStartHereCard = !isDemo && (!step1Done || !step2Done || !step3Done);
  const isCompletelyEmptyReal = !isDemo && summary.roomCount === 0 && summary.sortedBills.length === 0;

  // FIX 9: "What should I do next?" helper strip (Real Mode only, when useful)
  const verifiedTaskCount = workspace.tasks.filter((t) => computeTaskMV(workspace, t).verificationLabel === 'VERIFIED (self-reported)').length;
  let nextStepHint: { text: string; href: string; cta: string } | null = null;
  if (!isDemo && !showStartHereCard) {
    if (summary.roomCount === 0) {
      nextStepHint = { text: 'Add your first room to start tracking usage.', href: '/rooms', cta: 'Add a room →' };
    } else if (summary.sortedBills.length === 0) {
      nextStepHint = { text: 'Add a monthly bill to see anomalies and penalties.', href: '/bills', cta: 'Add a bill →' };
    } else if (allFindings.length === 0 && (workspace.calendarEvents || []).length === 0) {
      nextStepHint = { text: 'Looks healthy. Add a calendar event below to explain holiday dips or exam weeks.', href: '#calendar-panel', cta: 'Add calendar event' };
    } else if (allFindings.length > 0 && workspace.tasks.length === 0) {
      nextStepHint = { text: `You have ${allFindings.length} finding${allFindings.length > 1 ? 's' : ''}. Click Assign Fix below to track them.`, href: '#findings-section', cta: 'Review findings' };
    } else if (workspace.tasks.length > 0 && verifiedTaskCount === 0) {
      nextStepHint = { text: 'Select baseline and post-fix months on a task to verify savings.', href: '/tasks', cta: 'Go to Tasks →' };
    }
  }

  const baseColor = division === 'ELECTRICITY' ? '#047857' : division === 'WATER' ? '#0284c7' : '#d97706';
  const latestSplit = summary.latestBill
    ? splitBillCharges(summary.latestBill, workspace.college.tariffPerKwh)
    : null;
  const totalWasteLatest = summary.latestWetKg + summary.latestDryKg;
  const wetSharePct = totalWasteLatest > 0 ? Math.round((summary.latestWetKg / totalWasteLatest) * 100) : 0;
  const hasAnyWasteData =
    (!hideRoomLogs && workspace.monthlyLogs.some((l) => l.wasteWetKg > 0 || l.wasteDryKg > 0)) ||
    workspace.bills.some((b) => (b.totalWasteKg ?? 0) > 0);
  const currentMonthLabel = new Date().toISOString().slice(0, 7);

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
    setShowProfileForm(false);
    showToast(`Saved profile for ${collegeName.trim()}! Step 1 complete.`);
  }

  function handleAddCalendarEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!calTitle.trim()) return;
    const now = nowIsoTimestamp();
    updateWorkspace((prev) => {
      if (!prev.calendarEvents) prev.calendarEvents = [];
      prev.calendarEvents.unshift({
        id: 'cal_' + Date.now(),
        month: calMonth,
        type: calType,
        title: calTitle.trim(),
        days: Number(calDays) || 1,
        scope: calScope,
        createdAt: now,
        updatedAt: now,
        isEdited: false,
      });
      return prev;
    });
    setCalTitle('');
    showToast('Added calendar event — monthly baselines updated!');
  }

  function handleDeleteCalendarEvent(id: string) {
    updateWorkspace((prev) => {
      prev.calendarEvents = (prev.calendarEvents || []).filter((c) => c.id !== id);
      return prev;
    });
  }

  function handleAssignFix(f: WasteFinding) {
    const now = nowIsoTimestamp();
    updateWorkspace((prev) => {
      const exists = prev.tasks.some((t) => t.title.toLowerCase() === f.suggestedTask.toLowerCase());
      if (!exists) {
        prev.tasks.unshift({
          id: Date.now(),
          roomName: f.where.split(' (')[0],
          resource: f.resource,
          unit: f.unit,
          title: f.suggestedTask,
          owner:
            f.resource === 'WATER'
              ? 'Campus Plumber'
              : f.resource === 'WASTE'
                ? 'Housekeeping Supervisor'
                : 'Campus Electrician',
          status: 'OPEN',
          baselineMonths: f.triggerMonth ? [f.triggerMonth] : [],
          postMonths: [],
          beforeValue: f.beforeValue,
          afterValue: null,
          monthlySavingsInr: f.estSavingsInr,
          assumptions: f.assumptions,
          proofNote: '',
          signedBy: '',
          createdAt: now,
          updatedAt: now,
          isEdited: false,
        });
      }
      return prev;
    });
    showToast('Added repair task with pre-filled baseline month & audit assumptions!');
    router.push('/tasks');
  }

  function toggleFindingExpand(id: string) {
    setExpandedFindings((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="space-y-6">
      {/* FIX 5: Plain-English tagline under H1 */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Home Overview</h1>
          <p className="text-sm text-slate-600">
            See where your campus is using more than it should — and what to fix first.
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

      {/* FIX 9: "What should I do next?" helper strip (Real Mode) */}
      {nextStepHint && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              <strong>Next step:</strong> {nextStepHint.text}
            </span>
          </div>
          <Link
            href={nextStepHint.href}
            className="px-3 py-1.5 rounded-lg bg-[#0b1220] text-white font-semibold hover:bg-slate-800 transition"
          >
            {nextStepHint.cta}
          </Link>
        </div>
      )}

      {/* FIX 11: "Start here" 3-step guided card for first-time Real Campus setup */}
      {showStartHereCard && (
        <section className="card-surface rounded-xl p-6 space-y-5 border-emerald-300/80 bg-gradient-to-br from-white to-emerald-50/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200 mb-1">
                START HERE · REAL CAMPUS SETUP
              </span>
              <h2 className="text-lg font-bold text-slate-900">Get your college audit running in 3 simple steps</h2>
              <p className="text-xs text-slate-600">Each step checks itself off automatically. This guide hides once all 3 are complete.</p>
            </div>
            <button
              type="button"
              onClick={() => switchMode('DEMO')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100"
            >
              Or Explore Demo Mode First →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <button
              type="button"
              onClick={() => setShowProfileForm((v) => !v)}
              className={`text-left p-4 rounded-xl border transition space-y-1 ${
                step1Done ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-slate-300 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Step 1: Set up college profile</span>
                {step1Done ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-600">To do</span>}
              </div>
              <p className="text-[11px] text-slate-600">
                {step1Done ? `${workspace.college.name} (₹${workspace.college.tariffPerKwh}/kWh)` : 'Enter college name, city, electricity rate, and sanctioned load.'}
              </p>
            </button>

            <Link
              href="/rooms"
              className={`block p-4 rounded-xl border transition space-y-1 ${
                step2Done ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-slate-300 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Step 2: Add a building and a room</span>
                {step2Done ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <ArrowRight className="w-4 h-4 text-slate-400" />}
              </div>
              <p className="text-[11px] text-slate-600">
                {step2Done ? `${summary.buildingCount} building(s), ${summary.roomCount} room(s) added.` : 'Tell us what is on each floor so we can estimate expected usage.'}
              </p>
            </Link>

            <Link
              href="/bills"
              className={`block p-4 rounded-xl border transition space-y-1 ${
                step3Done ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-slate-300 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Step 3: Upload your first bill</span>
                {step3Done ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <ArrowRight className="w-4 h-4 text-slate-400" />}
              </div>
              <p className="text-[11px] text-slate-600">
                {step3Done ? `${summary.sortedBills.length} bill(s) recorded.` : 'Enter a monthly bill or upload an Excel sheet to detect spikes.'}
              </p>
            </Link>
          </div>

          {(!step1Done || showProfileForm) && (
            <form
              onSubmit={handleSaveCollege}
              className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs"
            >
              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">College / Institute Name</label>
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
          )}
        </section>
      )}

      {/* FIX 8: Friendly Empty State when Real Campus has zero data */}
      {isCompletelyEmptyReal && (
        <section className="card-surface rounded-xl p-6 text-center space-y-2.5 border-dashed border-slate-300 bg-white">
          <h2 className="text-base font-bold text-slate-900">Nothing to show yet.</h2>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Add your first room or upload a bill to get started and see where your campus is overspending.
          </p>
          <div className="pt-1 flex justify-center gap-2">
            <Link
              href="/rooms"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              Start with a room →
            </Link>
            <Link
              href="/bills"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50"
            >
              Upload a bill →
            </Link>
          </div>
        </section>
      )}

      {!isCompletelyEmptyReal && (
        <>
          <GuideBanner text="Pick a utility division below (Electricity, Water, or Waste). Every finding compares actual usage against your expected baseline (the normal usage for that month) and shows a clear confidence level." />

          {/* Utility Division Switcher + FIX 3 Fallback Test Toggle */}
          <section aria-label="Utility Divisions" className="space-y-2.5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(
                [
                  {
                    id: 'ELECTRICITY',
                    label: 'Electricity Division',
                    sub: 'EB Bills · Sub-Meters · PF Fines',
                    icon: Zap,
                    count: allFindings.filter((f) => f.resource === 'ELECTRICITY').length,
                    activeRing: 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600',
                    iconColor: 'text-emerald-700 bg-emerald-100',
                  },
                  {
                    id: 'WATER',
                    label: 'Water Division',
                    sub: 'Daily Water Norms · Tankers · Leaks',
                    icon: Droplets,
                    count: allFindings.filter((f) => f.resource === 'WATER').length,
                    activeRing: 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600',
                    iconColor: 'text-sky-700 bg-sky-100',
                  },
                  {
                    id: 'WASTE',
                    label: 'Waste Division',
                    sub: 'Waste Weight · Wet/Dry · Compost',
                    icon: Recycle,
                    count: allFindings.filter((f) => f.resource === 'WASTE').length,
                    activeRing: 'border-amber-600 bg-amber-50/70 ring-1 ring-amber-600',
                    iconColor: 'text-amber-700 bg-amber-100',
                  },
                ] as const
              ).map((d) => {
                const Icon = d.icon;
                const active = division === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDivision(d.id)}
                    className={`text-left p-4 rounded-xl border transition flex items-center justify-between gap-3 ${
                      active ? d.activeRing : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${d.iconColor}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{d.label}</div>
                        <div className="text-[11px] text-slate-600">{d.sub}</div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        d.count > 0 ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {d.count > 0 ? `${d.count} Alert${d.count > 1 ? 's' : ''}` : 'Normal'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* FIX 3: Hide room logs toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hideRoomLogs}
                  onChange={(e) => setHideRoomLogs(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="font-medium">Hide room logs — test total-only fallback</span>
              </label>
              <span className="text-[11px] text-slate-500">
                Simulates a college with no sub-meters without changing your saved data.
              </span>
            </div>

            {hideRoomLogs && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  <strong>Room logs hidden</strong> — showing total-only fallback findings. Uncheck to restore room-level findings.
                </span>
              </div>
            )}
          </section>

          {/* Division-Specific Layer 1 KPI & Bill/Source Split Row (FIX 4 & FIX 6) */}
          {division === 'ELECTRICITY' && (
            <section className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <article className="card-surface rounded-xl p-4 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Energy Charges (Latest)</span>
                    <DemoPill isDemo={isDemo} />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">
                    {latestSplit ? fmtInr(latestSplit.energyChargeInr) : '₹0'}
                  </div>
                  <div className="text-xs text-slate-600">
                    {summary.latestBill
                      ? `${summary.latestBill.kwh.toLocaleString('en-IN')} kWh × ₹${workspace.college.tariffPerKwh}/unit${summary.latestBill.solarKwh > 0 ? ` · Solar: ${summary.latestBill.solarKwh} kWh` : ''}${summary.latestBill.dgHours && summary.latestBill.dgHours > 0 ? ` · DG: ${(summary.latestBill.dieselLiters / summary.latestBill.dgHours).toFixed(1)} L/hr` : ''}`
                      : 'No EB bill scanned yet'}
                  </div>
                </article>
                <article className="card-surface rounded-xl p-4 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <TermTip
                        label="Fixed & Max Demand"
                        tip="Max Demand is the highest power spike recorded during the month in kVA. Exceeding your sanctioned load triggers extra utility fees."
                      />
                    </span>
                    <DemoPill isDemo={isDemo} />
                  </div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">
                    {latestSplit ? fmtInr(latestSplit.demandFixedInr) : '₹0'}
                  </div>
                  <div className="text-xs text-slate-600">
                    {summary.latestBill
                      ? `Highest spike (Max Demand): ${summary.latestBill.maxDemandKva} / ${workspace.college.sanctionedLoadKva} kVA`
                      : 'Sanctioned load & fixed fees'}
                  </div>
                </article>
                <article
                  className={`card-surface rounded-xl p-4 space-y-1 ${summary.totalPenalties > 0 ? 'border-red-200 bg-red-50/20' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider ${summary.totalPenalties > 0 ? 'text-red-700' : 'text-slate-500'}`}
                    >
                      <TermTip
                        label="Power Factor (PF) Fines"
                        tip="Estimated recoverable — assumes capacitor bank service raises PF above 0.90. Confirm with electrician."
                      />
                    </span>
                    <DemoPill isDemo={isDemo} />
                  </div>
                  <div className={`text-2xl font-bold tabular-nums ${summary.totalPenalties > 0 ? 'text-red-700' : 'text-slate-900'}`}>
                    {fmtInr(summary.totalPenalties)}
                  </div>
                  <div className="text-xs text-slate-600">
                    {summary.latestBill ? `Latest PF: ${summary.latestBill.powerFactor} (Keep ≥ 0.90)` : 'No fines recorded'}
                  </div>
                  {summary.totalPenalties > 0 && (
                    <div className="text-[10px] text-slate-500 leading-snug">
                      Estimated recoverable — assumes capacitor bank service raises PF above 0.90. Confirm with electrician.
                    </div>
                  )}
                </article>
                <article className="card-surface rounded-xl p-4 space-y-1.5 border-emerald-200/80 bg-emerald-50/20">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      <TermTip
                        label="Expected Electricity"
                        tip="Baseline is the expected electricity usage calculated from your current rooms and appliances."
                      />
                    </span>
                    <DemoPill isDemo={isDemo} />
                  </div>
                  <div className="text-2xl font-bold text-emerald-700 tabular-nums">
                    {summary.expectedElecKwh.toLocaleString('en-IN')} <span className="text-sm font-semibold">kWh</span>
                  </div>
                  <ProvisionalBadge />
                  <div className="text-xs text-slate-600">Est. savings: {fmtInr(summary.verifiedSavings)}/mo at ₹{workspace.college.tariffPerKwh}/kWh [ESTIMATE]</div>
                </article>
              </div>
              {latestSplit && (
                <p className="text-[11px] text-slate-500 px-1">
                  {latestSplit.isEstimated
                    ? 'Estimated split — energy = kWh × tariff, remainder = fixed/demand. Actual EB bill line items require manual entry on the Bills page.'
                    : 'Bill split uses your manually entered Energy and Fixed/Demand line items.'}
                </p>
              )}
            </section>
          )}

          {division === 'WATER' && (
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <article className="card-surface rounded-xl p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                    <TermTip
                      label="Expected Water"
                      tip="Calculated from Indian LPCD (Litres Per Person Per Day) norms multiplied by room headcount."
                    />
                  </span>
                  <DemoPill isDemo={isDemo} />
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {summary.expectedWaterKl} <span className="text-sm font-semibold text-slate-500">kL/mo</span>
                </div>
                <ProvisionalBadge />
                <div className="text-xs text-slate-600">Based on {summary.totalPeople} people across {summary.roomCount} spaces</div>
              </article>
              <article className="card-surface rounded-xl p-4 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Latest Logged Water</span>
                  <DemoPill isDemo={isDemo} />
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {summary.latestWaterKl} <span className="text-sm font-semibold text-slate-500">kL</span>
                </div>
                <div className="text-xs text-slate-600">
                  {summary.latestLogMonth ? `Month ${summary.latestLogMonth} block logs` : 'Upload block logs, total water, or tanker counts'}
                  {summary.latestBill?.rainwaterStpKl ? ` · STP/Rainwater: ${summary.latestBill.rainwaterStpKl} kL` : ''}
                </div>
              </article>
              <article className="card-surface rounded-xl p-4 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tanker Spend (Latest)</span>
                  <DemoPill isDemo={isDemo} />
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {summary.latestBill
                    ? fmtInr(Number(summary.latestBill.tankerLoads || 0) * Number(workspace.college.waterTankerCost || 1200))
                    : '₹0'}
                </div>
                <div className="text-xs text-slate-600">
                  {summary.latestBill ? `${summary.latestBill.tankerLoads} tanker loads × ₹${workspace.college.waterTankerCost}` : 'No tanker logs yet'}
                </div>
              </article>
              <article className="card-surface rounded-xl p-4 space-y-1 border-sky-200 bg-sky-50/20">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-800">Water Localization Rule</span>
                  <DemoPill isDemo={isDemo} />
                </div>
                <div className="text-sm font-bold text-slate-900 pt-1">Tank → Block → Floor</div>
                <div className="text-xs text-slate-600">Flags &gt;15% spikes above daily per-person water norms (LPCD) or ≥2 tankers/mo.</div>
              </article>
            </section>
          )}

          {division === 'WASTE' && (
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <article className="card-surface rounded-xl p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Expected Waste</span>
                  <DemoPill isDemo={isDemo} />
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {summary.expectedWasteKg.toLocaleString('en-IN')} <span className="text-sm font-semibold text-slate-500">kg/mo</span>
                </div>
                <ProvisionalBadge />
                <div className="text-xs text-slate-600">Scaled by {summary.totalPeople} occupants &amp; CPCB 2016 norms</div>
              </article>
              <article className="card-surface rounded-xl p-4 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Wet vs. Dry (Latest)</span>
                  <DemoPill isDemo={isDemo} />
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {summary.latestWetKg} / {summary.latestDryKg} <span className="text-sm font-semibold text-slate-500">kg</span>
                </div>
                <div className="text-xs text-slate-600">
                  {totalWasteLatest > 0 ? `${wetSharePct}% Wet · ${100 - wetSharePct}% Dry` : 'No collection weights logged yet'}
                </div>
              </article>
              <article className="card-surface rounded-xl p-4 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Per-Person Generation</span>
                  <DemoPill isDemo={isDemo} />
                </div>
                <div className="text-2xl font-bold text-slate-900 tabular-nums">
                  {summary.totalPeople > 0 ? Math.round((totalWasteLatest / summary.totalPeople) * 10) / 10 : 0}{' '}
                  <span className="text-sm font-semibold text-slate-500">kg/p</span>
                </div>
                <div className="text-xs text-slate-600">Normalized monthly waste per campus occupant</div>
              </article>
              <article className="card-surface rounded-xl p-4 space-y-1 border-amber-200 bg-amber-50/20">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Waste Localization Rule</span>
                  <DemoPill isDemo={isDemo} />
                </div>
                <div className="text-sm font-bold text-slate-900 pt-1">Collection Point → Block</div>
                <div className="text-xs text-slate-600">Flags &gt;15% weight spikes, trend jumps, or campus total overruns.</div>
              </article>
            </section>
          )}

          {/* Current Month (Provisional) Panel */}
          {summary.roomCount > 0 && (
            <section className="card-surface rounded-xl p-4 border-indigo-200/80 bg-indigo-50/25 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-700" />
                  <span className="text-xs font-bold text-slate-900">Current Month ({currentMonthLabel}) — Live Expected Projection</span>
                  <ProvisionalBadge />
                  <DemoPill isDemo={isDemo} />
                </div>
                <p className="text-[11px] text-slate-600">
                  Live estimate from current rooms &amp; appliances. Once you upload a bill for {currentMonthLabel}, it becomes a{' '}
                  <TermTip
                    label="frozen baseline"
                    tip="A frozen baseline is the expected value saved when a month is closed — adding appliances later never changes past months."
                  />.
                </p>
              </div>
              <div className="flex flex-wrap gap-4 text-xs tabular-nums">
                <div>
                  <div className="text-[10px] font-semibold uppercase text-slate-500">Electricity</div>
                  <div className="font-bold text-emerald-800">{summary.expectedElecKwh.toLocaleString('en-IN')} kWh</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase text-slate-500">Water</div>
                  <div className="font-bold text-sky-800">{summary.expectedWaterKl} kL</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase text-slate-500">Waste</div>
                  <div className="font-bold text-amber-800">{summary.expectedWasteKg.toLocaleString('en-IN')} kg</div>
                </div>
              </div>
            </section>
          )}

          {/* FIX 7: Progressive Disclosure on Finding Cards */}
          <section id="findings-section" className="card-surface rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Where Extra {division === 'ELECTRICITY' ? 'Electricity' : division === 'WATER' ? 'Water' : 'Waste'} Happened &amp; Why
                </h2>
                <p className="text-xs text-slate-600">
                  Short plain-English summary upfront — click <strong>Show all 3 checks</strong> on any card for full auditor evidence.
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  divisionFindings.length > 0
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {divisionFindings.length > 0 ? `${divisionFindings.length} Finding(s)` : 'Within Normal Target'}
              </span>
            </div>

            {divisionFindings.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {divisionFindings.map((f) => {
                  const isExpanded = Boolean(expandedFindings[f.id]);
                  const hasThreeChecks = Boolean(f.checkDetails && f.checkDetails.length > 0);
                  return (
                    <article
                      key={f.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                              f.confidence === 'HIGH'
                                ? 'bg-emerald-100 text-emerald-900'
                                : f.confidence === 'MEDIUM'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-slate-200 text-slate-800'
                            }`}
                          >
                            {f.confidence} CONFIDENCE
                          </span>
                          <DemoPill isDemo={isDemo} />
                        </div>

                        {/* Line 1: Short headline */}
                        <div className="text-sm font-bold text-slate-900">
                          {f.shortHeadline || `${f.where} — ${f.extraLabel}`}
                        </div>

                        {/* Line 2: One short sentence */}
                        <p className="text-xs text-slate-700 leading-relaxed">
                          <strong>Why:</strong> {f.shortWhy || f.reason}
                        </p>

                        {/* Line 3: Expandable 3-check details */}
                        {hasThreeChecks ? (
                          <div>
                            <button
                              type="button"
                              onClick={() => toggleFindingExpand(f.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900"
                            >
                              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                              {isExpanded ? 'Hide 3 checks' : 'Show all 3 checks'}
                            </button>
                            {isExpanded && (
                              <div className="mt-2 p-2.5 rounded-lg bg-white border border-slate-200 space-y-1 text-[11px] tabular-nums">
                                {f.checkDetails!.map((c, idx) => (
                                  <div key={idx} className={c.fired ? 'text-slate-900 font-medium' : 'text-slate-500'}>
                                    {c.fired ? '✓' : '·'} <strong>{c.label}:</strong> {c.detail}{' '}
                                    <span className={c.fired ? 'text-red-700 font-bold' : 'text-slate-400'}>
                                      ({c.fired ? 'FIRED' : 'ok'})
                                    </span>
                                  </div>
                                ))}
                                <div className="pt-1 border-t border-slate-100 text-[10px] text-slate-600 font-semibold">
                                  Confidence: {f.confidence} · {f.historyMonths} month{f.historyMonths === 1 ? '' : 's'} history
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-500">
                            {f.confidenceReason} · {f.historyMonths} mo history
                          </div>
                        )}

                        {!f.isFrozenBaseline && (
                          <div className="p-2 rounded bg-amber-50 border border-amber-200 text-[10px] text-amber-900 font-medium">
                            ⚠ computed from current appliances — adding appliances will change this month
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                          Est. ~{fmtInr(f.estSavingsInr)}/mo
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
                  );
                })}
              </div>
            ) : division === 'WASTE' && !hasAnyWasteData ? (
              <div className="p-4 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-950 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>No waste data — add collection-point logs or a total campus waste figure.</span>
              </div>
            ) : (
              <div className="p-4 rounded-lg bg-emerald-50/50 border border-emerald-200/70 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {summary.roomCount === 0
                    ? 'Add rooms and upload monthly bills or Excel logs to run anomaly checks for this division.'
                    : `No ${division.toLowerCase()} anomalies detected above frozen calendar-adjusted baselines.`}
                </span>
              </div>
            )}
          </section>

          {/* Chart + Campus Calendar Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-8 card-surface rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {division === 'ELECTRICITY' ? 'Electricity' : division === 'WATER' ? 'Water' : 'Waste'} Trend vs.{' '}
                    <TermTip
                      label="Frozen Baseline"
                      tip="Expected value saved when each month was closed — never changes retroactively when you add appliances."
                    />{' '}
                    <span className="text-xs font-semibold text-slate-500">({unitSuffix})</span>
                  </h2>
                  <p className="text-xs text-slate-600">
                    Gray bar = frozen expected value adjusted for calendar events. Colored bar = actual (turns <strong className="text-red-600">red</strong> on spike).
                  </p>
                </div>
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
              </div>

              {hasUnfrozenChartMonth && (
                <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-medium">
                  ⚠ One or more chart months are computed from current appliances — adding appliances will change unfrozen months.
                </div>
              )}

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
                        name={`Frozen Baseline (${unitSuffix})`}
                        fill="#cbd5e1"
                        fillOpacity={0.5}
                        barSize={42}
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar dataKey="actual" name={`Actual (${unitSuffix})`} barSize={26} radius={[6, 6, 0, 0]}>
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

            {/* Campus Calendar Panel */}
            <section id="calendar-panel" className="lg:col-span-4 card-surface rounded-xl p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-700" />
                  <h2 className="text-sm font-bold text-slate-900">Campus Calendar Adjustments</h2>
                </div>
                <p className="text-[11px] text-slate-600">
                  Holidays lower expected usage; exams and events raise it — scoped to All Campus, a Building, a specific Floor, or a Room.
                </p>
                <form onSubmit={handleAddCalendarEvent} className="space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="month"
                      value={calMonth}
                      onChange={(e) => setCalMonth(e.target.value)}
                      className="border border-slate-300 rounded-md px-2 py-1 bg-white"
                    />
                    <select
                      value={calType}
                      onChange={(e) => setCalType(e.target.value as 'HOLIDAY' | 'EXAM' | 'EVENT')}
                      className="border border-slate-300 rounded-md px-2 py-1 bg-white"
                    >
                      <option value="HOLIDAY">Holiday (Lowers)</option>
                      <option value="EXAM">Exams (Raises)</option>
                      <option value="EVENT">Event (Raises)</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    required
                    value={calTitle}
                    onChange={(e) => setCalTitle(e.target.value)}
                    placeholder="e.g. Diwali Break or Floor 1 Lab Exam"
                    className="w-full border border-slate-300 rounded-md px-2.5 py-1 bg-white"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={calDays}
                      onChange={(e) => setCalDays(Number(e.target.value))}
                      placeholder="Days"
                      className="border border-slate-300 rounded-md px-2 py-1 bg-white tabular-nums"
                    />
                    <select
                      value={calScope}
                      onChange={(e) => setCalScope(e.target.value)}
                      className="border border-slate-300 rounded-md px-2 py-1 bg-white"
                    >
                      <option value="ALL_CAMPUS">All Campus</option>
                      {workspace.buildings.map((b) => (
                        <React.Fragment key={b.id}>
                          <option value={b.name}>{b.name} (Whole Building)</option>
                          {b.floors.map((fl) => (
                            <option key={fl.id} value={`${b.name} · ${fl.name}`}>
                              {b.name} · {fl.name}
                            </option>
                          ))}
                        </React.Fragment>
                      ))}
                      {summary.rooms.map((x) => (
                        <option key={x.room.id} value={x.room.name}>
                          Room: {x.room.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-1.5 rounded-lg bg-[#0b1220] hover:bg-slate-800 text-white font-semibold text-xs"
                  >
                    Add Calendar Adjustment
                  </button>
                </form>

                <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                  {(workspace.calendarEvents || []).length === 0 ? (
                    <div className="text-[11px] text-slate-500 italic">No holidays or events logged yet.</div>
                  ) : (
                    (workspace.calendarEvents || []).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {ev.title} ({ev.days}d)
                          </div>
                          <div className="text-slate-500">
                            {ev.month} · {ev.type} · {ev.scope === 'ALL_CAMPUS' ? 'All Campus' : ev.scope}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteCalendarEvent(ev.id)}
                          aria-label="Remove event"
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Division-Tailored Normalized Room Table */}
          <section className="card-surface rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {division === 'ELECTRICITY'
                    ? 'Buildings & Rooms — Expected Electricity'
                    : division === 'WATER'
                      ? 'Buildings & Rooms — Expected Water'
                      : 'Buildings & Rooms — Expected Waste'}
                </h2>
                <p className="text-xs text-slate-600">
                  {summary.buildingCount} buildings · {summary.floorCount} floors · {summary.roomCount} rooms · {summary.totalPeople} people · {summary.totalArea} m²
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
                      <th className="p-2.5">Room / Zone</th>
                      <th className="p-2.5">People / Area</th>
                      {division === 'ELECTRICITY' && (
                        <>
                          <th className="p-2.5">Expected Power</th>
                          <th className="p-2.5">Per Person</th>
                          <th className="p-2.5">
                            <TermTip label="EUI (kWh/m²)" tip="Energy Use Intensity: electricity used per square metre per month." />
                          </th>
                          <th className="p-2.5">Est. Cost / Mo</th>
                        </>
                      )}
                      {division === 'WATER' && (
                        <>
                          <th className="p-2.5">
                            <TermTip label="Daily Water (LPCD)" tip="Litres Per Person Per Day — Indian BIS IS 1172 / CPHEEO standard." />
                          </th>
                          <th className="p-2.5">Expected Water</th>
                          <th className="p-2.5">Tanker Equiv.</th>
                        </>
                      )}
                      {division === 'WASTE' && (
                        <>
                          <th className="p-2.5">Expected Waste</th>
                          <th className="p-2.5">Per Person / Mo</th>
                          <th className="p-2.5">Zone Driver</th>
                        </>
                      )}
                      <th className="p-2.5">Benchmark Source</th>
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
                        {division === 'ELECTRICITY' && (
                          <>
                            <td className="p-2.5 font-semibold">{stats.kwh.toLocaleString('en-IN')} kWh</td>
                            <td className="p-2.5 font-medium text-slate-700">{stats.kwhPerPerson} kWh/p</td>
                            <td className="p-2.5 font-medium text-slate-700">{stats.kwhPerSqm} kWh/m²</td>
                            <td className="p-2.5 font-semibold text-emerald-700">
                              {fmtInr(stats.kwh * Number(workspace.college.tariffPerKwh || 8.5))}
                            </td>
                          </>
                        )}
                        {division === 'WATER' && (
                          <>
                            <td className="p-2.5 text-slate-700">{stats.waterLitersPerPersonDay} L/person/day</td>
                            <td className="p-2.5 font-semibold text-sky-700">{stats.expectedWaterKl} kL/mo</td>
                            <td className="p-2.5 text-slate-600">~{Math.max(1, Math.round(stats.expectedWaterKl / 12))} tankers</td>
                          </>
                        )}
                        {division === 'WASTE' && (
                          <>
                            <td className="p-2.5 font-semibold text-amber-700">{stats.expectedWasteKg} kg/mo</td>
                            <td className="p-2.5 text-slate-700">{stats.wasteKgPerPersonMo} kg/p</td>
                            <td className="p-2.5 text-slate-600">{room.type}</td>
                          </>
                        )}
                        <td className="p-2.5 text-[11px] text-slate-500 max-w-xs">{stats.benchmarkRef}</td>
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
        </>
      )}
    </div>
  );
}
