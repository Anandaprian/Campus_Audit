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
    <span className="inline-flex items-center px-1.5 py-0.5 rounded-[2px] bg-[#fdf6e7] text-[#8a5a0a] border border-[#e5c98a] text-[11px] font-bold tracking-wide">
      [DEMO DATA]
    </span>
  );
}

function ProvisionalBadge() {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] bg-[#eef2f5] text-[#17324d] border border-[#d5dce3] text-[11px] font-semibold">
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
  const [calType, setCalType] = useState<'HOLIDAY' | 'EVENT'>('HOLIDAY');
  const [calTitle, setCalTitle] = useState('');
  const [calDays, setCalDays] = useState(3);
  const [calScope, setCalScope] = useState('ALL_CAMPUS');

  const daysInSelectedMonth = useMemo(() => {
    const parts = calMonth.split('-').map(Number);
    if (parts.length !== 2 || !parts[0] || !parts[1]) return 31;
    return new Date(parts[0], parts[1], 0).getDate();
  }, [calMonth]);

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
    return <div className="p-6 text-[14px] text-[#47596b]">Loading your campus workspace...</div>;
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

  const baseColor = '#17324d';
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="portal-page-title">Home Overview</h1>
          <p className="text-[14px] text-[#47596b] mt-1">
            See where your campus is using more than it should — and what to fix first.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/rooms" className="portal-btn-primary inline-flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Building / Room
          </Link>
          <Link href="/bills" className="portal-btn-secondary inline-flex items-center gap-2">
            <ScanLine className="w-4 h-4" />
            Scan Bill / Upload Excel
          </Link>
        </div>
      </div>

      {/* FIX 9: "What should I do next?" helper strip (Real Mode) */}
      {nextStepHint && (
        <div className="rounded-[2px] border border-[#b9dccb] bg-[#eaf5f0] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[14px] text-[#14222f]">
          <div className="flex items-center gap-2.5">
            <Compass className="w-4 h-4 text-[#0c5c42] shrink-0" />
            <span>
              <strong className="text-[#0c5c42]">Next step:</strong> {nextStepHint.text}
            </span>
          </div>
          <Link href={nextStepHint.href} className="portal-btn-primary inline-flex items-center">
            {nextStepHint.cta}
          </Link>
        </div>
      )}

      {/* FIX 11: "Start here" 3-step guided card for first-time Real Campus setup */}
      {showStartHereCard && (
        <section className="card-surface p-6 space-y-5 border-[#17324d]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-block px-2 py-0.5 rounded-[2px] text-[12px] font-bold bg-[#eaf5f0] text-[#0c5c42] border border-[#b9dccb] mb-1.5">
                START HERE · REAL CAMPUS SETUP
              </span>
              <h2 className="text-[20px] font-bold text-[#17324d]">Get your college audit running in 3 simple steps</h2>
              <p className="text-[14px] text-[#47596b] mt-0.5">Each step checks itself off automatically. This guide hides once all 3 are complete.</p>
            </div>
            <button
              type="button"
              onClick={() => switchMode('DEMO')}
              className="portal-btn-secondary"
            >
              Or Explore Demo Mode First →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[14px]">
            <button
              type="button"
              onClick={() => setShowProfileForm((v) => !v)}
              className={`text-left p-4 rounded-[2px] border space-y-1.5 ${
                step1Done ? 'bg-[#eaf5f0] border-[#b9dccb]' : 'bg-white border-[#d5dce3] hover:border-[#17324d]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#17324d]">Step 1: Set up college profile</span>
                {step1Done ? <CheckCircle2 className="w-4 h-4 text-[#0c5c42]" /> : <span className="px-2 py-0.5 rounded-[2px] bg-[#eef2f5] text-[12px] font-semibold text-[#47596b]">To do</span>}
              </div>
              <p className="text-[13px] text-[#47596b]">
                {step1Done ? `${workspace.college.name} (₹${workspace.college.tariffPerKwh}/kWh)` : 'Enter college name, city, electricity rate, and sanctioned load.'}
              </p>
            </button>

            <Link
              href="/rooms"
              className={`block p-4 rounded-[2px] border space-y-1.5 ${
                step2Done ? 'bg-[#eaf5f0] border-[#b9dccb]' : 'bg-white border-[#d5dce3] hover:border-[#17324d]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#17324d]">Step 2: Add a building and a room</span>
                {step2Done ? <CheckCircle2 className="w-4 h-4 text-[#0c5c42]" /> : <ArrowRight className="w-4 h-4 text-[#47596b]" />}
              </div>
              <p className="text-[13px] text-[#47596b]">
                {step2Done ? `${summary.buildingCount} building(s), ${summary.roomCount} room(s) added.` : 'Tell us what is on each floor so we can estimate expected usage.'}
              </p>
            </Link>

            <Link
              href="/bills"
              className={`block p-4 rounded-[2px] border space-y-1.5 ${
                step3Done ? 'bg-[#eaf5f0] border-[#b9dccb]' : 'bg-white border-[#d5dce3] hover:border-[#17324d]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#17324d]">Step 3: Upload your first bill</span>
                {step3Done ? <CheckCircle2 className="w-4 h-4 text-[#0c5c42]" /> : <ArrowRight className="w-4 h-4 text-[#47596b]" />}
              </div>
              <p className="text-[13px] text-[#47596b]">
                {step3Done ? `${summary.sortedBills.length} bill(s) recorded.` : 'Enter a monthly bill or upload an Excel sheet to detect spikes.'}
              </p>
            </Link>
          </div>

          {(!step1Done || showProfileForm) && (
            <form
              onSubmit={handleSaveCollege}
              className="grid grid-cols-1 md:grid-cols-4 gap-4 p-5 rounded-[2px] bg-[#f8fafb] border border-[#d5dce3]"
            >
              <div className="md:col-span-2">
                <label className="block text-[13px] font-semibold text-[#17324d] mb-1">College / Institute Name</label>
                <input
                  type="text"
                  required
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  placeholder="e.g. Government Engineering College"
                  className="w-full portal-input"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#17324d] mb-1">City / Town</label>
                <input
                  type="text"
                  value={collegeCity}
                  onChange={(e) => setCollegeCity(e.target.value)}
                  placeholder="e.g. Puducherry"
                  className="w-full portal-input"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Electricity Rate (₹ / unit)</label>
                <input
                  type="number"
                  step="0.1"
                  value={tariff}
                  onChange={(e) => setTariff(Number(e.target.value))}
                  className="w-full portal-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Sanctioned Load (kVA)</label>
                <input
                  type="number"
                  value={loadKva}
                  onChange={(e) => setLoadKva(Number(e.target.value))}
                  className="w-full portal-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#17324d] mb-1">Diesel Price (₹ / Liter)</label>
                <input
                  type="number"
                  step="0.5"
                  value={diesel}
                  onChange={(e) => setDiesel(Number(e.target.value))}
                  className="w-full portal-input tabular-nums"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button type="submit" className="portal-btn-primary">
                  Save College Profile
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* FIX 8: Friendly Empty State when Real Campus has zero data */}
      {isCompletelyEmptyReal && (
        <section className="card-surface p-8 text-center space-y-3 border-dashed border-[#b8c5d1]">
          <h2 className="text-[18px] font-bold text-[#17324d]">Nothing to show yet.</h2>
          <p className="text-[14px] text-[#47596b] max-w-md mx-auto">
            Add your first room or upload a bill to get started and see where your campus is overspending.
          </p>
          <div className="pt-1 flex flex-wrap justify-center gap-2.5">
            <Link href="/rooms" className="portal-btn-primary inline-flex items-center gap-1.5">
              Start with a room →
            </Link>
            <Link href="/bills" className="portal-btn-secondary inline-flex items-center gap-1.5">
              Upload a bill →
            </Link>
          </div>
        </section>
      )}

      {!isCompletelyEmptyReal && (
        <>
          <GuideBanner text="Pick a utility division below (Electricity, Water, or Waste). Every finding compares actual usage against your expected baseline (the normal usage for that month) and shows a clear confidence level." />

          {/* Utility Division Switcher + FIX 3 Fallback Test Toggle */}
          <section aria-label="Utility Divisions" className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  {
                    id: 'ELECTRICITY',
                    label: 'Electricity Division',
                    sub: 'EB Bills · Sub-Meters · PF Fines',
                    icon: Zap,
                    count: allFindings.filter((f) => f.resource === 'ELECTRICITY').length,
                    markerColor: '#0c5c42',
                  },
                  {
                    id: 'WATER',
                    label: 'Water Division',
                    sub: 'Daily Water Norms · Tankers · Leaks',
                    icon: Droplets,
                    count: allFindings.filter((f) => f.resource === 'WATER').length,
                    markerColor: '#1c6391',
                  },
                  {
                    id: 'WASTE',
                    label: 'Waste Division',
                    sub: 'Waste Weight · Wet/Dry · Compost',
                    icon: Recycle,
                    count: allFindings.filter((f) => f.resource === 'WASTE').length,
                    markerColor: '#8a5a0a',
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
                    style={{ borderTopWidth: '3px', borderTopColor: d.markerColor }}
                    className={`text-left p-4 rounded-[2px] border flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#17324d] border-[#17324d] text-white'
                        : 'bg-white border-[#d5dce3] text-[#14222f] hover:bg-[#eef2f5]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className="w-5 h-5 shrink-0"
                        style={{ color: active ? '#ffffff' : d.markerColor }}
                      />
                      <div className="min-w-0">
                        <div className={`text-[15px] font-bold ${active ? 'text-white' : 'text-[#17324d]'}`}>{d.label}</div>
                        <div className={`text-[13px] truncate ${active ? 'text-[#d5dce3]' : 'text-[#47596b]'}`}>{d.sub}</div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-[2px] text-[12px] font-bold shrink-0 ${
                        d.count > 0
                          ? active
                            ? 'bg-[#a3342a] text-white'
                            : 'bg-[#fdf2f2] text-[#a3342a] border border-[#e6b8b4]'
                          : active
                            ? 'bg-[#35506b] text-white'
                            : 'bg-[#eef2f5] text-[#47596b]'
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
              <label className="inline-flex items-center gap-2 text-[14px] text-[#14222f] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hideRoomLogs}
                  onChange={(e) => setHideRoomLogs(e.target.checked)}
                  className="border-[#b8c5d1]"
                />
                <span className="font-medium">Hide room logs — test total-only fallback</span>
              </label>
              <span className="text-[13px] text-[#47596b]">
                Simulates a college with no sub-meters without changing your saved data.
              </span>
            </div>

            {hideRoomLogs && (
              <div className="rounded-[2px] border border-[#e5c98a] bg-[#fdf6e7] px-4 py-3 text-[14px] text-[#14222f] flex items-center gap-2.5">
                <EyeOff className="w-4 h-4 text-[#8a5a0a] shrink-0" />
                <span>
                  <strong className="text-[#8a5a0a]">Room logs hidden</strong> — showing total-only fallback findings. Uncheck to restore room-level findings.
                </span>
              </div>
            )}
          </section>

          {/* Desktop 420px Left Stacked KPI Panel + Right Trend Chart */}
          <div className="flex flex-col lg:flex-row gap-6 items-stretch">
            {/* Left Stacked KPI Panel (420px on desktop) */}
            <div className="w-full lg:w-[420px] shrink-0 flex flex-col gap-2">
              {division === 'ELECTRICITY' && (
                <>
                  <section className="card-surface divide-y divide-[#e3e8ed] flex-1 flex flex-col justify-between">
                    <article className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#47596b]">Energy Charges (Latest)</span>
                        <DemoPill isDemo={isDemo} />
                      </div>
                      <div className="portal-kpi-value text-[#17324d]">
                        {latestSplit ? fmtInr(latestSplit.energyChargeInr) : '₹0'}
                      </div>
                      <div className="text-[13px] text-[#47596b]">
                        {summary.latestBill
                          ? `${summary.latestBill.kwh.toLocaleString('en-IN')} kWh × ₹${workspace.college.tariffPerKwh}/unit${summary.latestBill.solarKwh > 0 ? ` · Solar: ${summary.latestBill.solarKwh} kWh` : ''}${summary.latestBill.dgHours && summary.latestBill.dgHours > 0 ? ` · DG: ${(summary.latestBill.dieselLiters / summary.latestBill.dgHours).toFixed(1)} L/hr` : ''}`
                          : 'No EB bill scanned yet'}
                      </div>
                    </article>

                    <article className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#47596b]">
                          <TermTip
                            label="Fixed & Max Demand"
                            tip="Max Demand is the highest power spike recorded during the month in kVA. Exceeding your sanctioned load triggers extra utility fees."
                          />
                        </span>
                        <DemoPill isDemo={isDemo} />
                      </div>
                      <div className="portal-kpi-value text-[#17324d]">
                        {latestSplit ? fmtInr(latestSplit.demandFixedInr) : '₹0'}
                      </div>
                      <div className="text-[13px] text-[#47596b]">
                        {summary.latestBill
                          ? `Highest spike (Max Demand): ${summary.latestBill.maxDemandKva} / ${workspace.college.sanctionedLoadKva} kVA`
                          : 'Sanctioned load & fixed fees'}
                      </div>
                    </article>

                    <article className={`p-4 space-y-1 ${summary.totalPenalties > 0 ? 'bg-[#fdf2f2]' : ''}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[13px] font-semibold ${summary.totalPenalties > 0 ? 'text-[#a3342a]' : 'text-[#47596b]'}`}>
                          <TermTip
                            label="Power Factor (PF) Fines"
                            tip="Estimated recoverable — assumes capacitor bank service raises PF above 0.90. Confirm with electrician."
                          />
                        </span>
                        <DemoPill isDemo={isDemo} />
                      </div>
                      <div className={`portal-kpi-value ${summary.totalPenalties > 0 ? 'text-[#a3342a]' : 'text-[#17324d]'}`}>
                        {fmtInr(summary.totalPenalties)}
                      </div>
                      <div className="text-[13px] text-[#47596b]">
                        {summary.latestBill ? `Latest PF: ${summary.latestBill.powerFactor} (Keep ≥ 0.90)` : 'No fines recorded'}
                      </div>
                      {summary.totalPenalties > 0 && (
                        <div className="text-[12px] text-[#47596b] leading-snug pt-0.5">
                          Estimated recoverable — assumes capacitor bank service raises PF above 0.90. Confirm with electrician.
                        </div>
                      )}
                    </article>

                    <article className="p-4 space-y-1.5 bg-[#f4faf7]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#0c5c42]">
                          <TermTip
                            label="Expected Electricity"
                            tip="Baseline is the expected electricity usage calculated from your current rooms and appliances."
                          />
                        </span>
                        <DemoPill isDemo={isDemo} />
                      </div>
                      <div className="portal-kpi-value text-[#0c5c42]">
                        {summary.expectedElecKwh.toLocaleString('en-IN')} <span className="text-[15px] font-semibold">kWh</span>
                      </div>
                      <ProvisionalBadge />
                      <div className="text-[13px] text-[#47596b]">Est. savings: {fmtInr(summary.verifiedSavings)}/mo at ₹{workspace.college.tariffPerKwh}/kWh [ESTIMATE]</div>
                    </article>
                  </section>
                  {latestSplit && (
                    <p className="text-[12px] text-[#47596b] px-1">
                      {latestSplit.isEstimated
                        ? 'Estimated split — energy = kWh × tariff, remainder = fixed/demand. Actual EB bill line items require manual entry on the Bills page.'
                        : 'Bill split uses your manually entered Energy and Fixed/Demand line items.'}
                    </p>
                  )}
                </>
              )}

              {division === 'WATER' && (
                <section className="card-surface divide-y divide-[#e3e8ed] flex-1 flex flex-col justify-between">
                  <article className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#1c6391]">
                        <TermTip
                          label="Expected Water"
                          tip="Calculated from Indian LPCD (Litres Per Person Per Day) norms multiplied by room headcount."
                        />
                      </span>
                      <DemoPill isDemo={isDemo} />
                    </div>
                    <div className="portal-kpi-value text-[#17324d]">
                      {summary.expectedWaterKl} <span className="text-[15px] font-semibold text-[#47596b]">kL/mo</span>
                    </div>
                    <ProvisionalBadge />
                    <div className="text-[13px] text-[#47596b]">Based on {summary.totalPeople} people across {summary.roomCount} spaces</div>
                  </article>

                  <article className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#47596b]">Latest Logged Water</span>
                      <DemoPill isDemo={isDemo} />
                    </div>
                    <div className="portal-kpi-value text-[#17324d]">
                      {summary.latestWaterKl} <span className="text-[15px] font-semibold text-[#47596b]">kL</span>
                    </div>
                    <div className="text-[13px] text-[#47596b]">
                      {summary.latestLogMonth ? `Month ${summary.latestLogMonth} block logs` : 'Upload block logs, total water, or tanker counts'}
                      {summary.latestBill?.rainwaterStpKl ? ` · STP/Rainwater: ${summary.latestBill.rainwaterStpKl} kL` : ''}
                    </div>
                  </article>

                  <article className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#47596b]">Tanker Spend (Latest)</span>
                      <DemoPill isDemo={isDemo} />
                    </div>
                    <div className="portal-kpi-value text-[#17324d]">
                      {summary.latestBill
                        ? fmtInr(Number(summary.latestBill.tankerLoads || 0) * Number(workspace.college.waterTankerCost || 1200))
                        : '₹0'}
                    </div>
                    <div className="text-[13px] text-[#47596b]">
                      {summary.latestBill ? `${summary.latestBill.tankerLoads} tanker loads × ₹${workspace.college.waterTankerCost}` : 'No tanker logs yet'}
                    </div>
                  </article>

                  <article className="p-4 space-y-1 bg-[#edf5fa]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#1c6391]">Water Localization Rule</span>
                      <DemoPill isDemo={isDemo} />
                    </div>
                    <div className="text-[16px] font-bold text-[#17324d] pt-0.5">Tank → Block → Floor</div>
                    <div className="text-[13px] text-[#47596b]">Flags &gt;15% spikes above daily per-person water norms (LPCD) or ≥2 tankers/mo.</div>
                  </article>
                </section>
              )}

              {division === 'WASTE' && (
                <section className="card-surface divide-y divide-[#e3e8ed] flex-1 flex flex-col justify-between">
                  <article className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#8a5a0a]">Expected Waste</span>
                      <DemoPill isDemo={isDemo} />
                    </div>
                    <div className="portal-kpi-value text-[#17324d]">
                      {summary.expectedWasteKg.toLocaleString('en-IN')} <span className="text-[15px] font-semibold text-[#47596b]">kg/mo</span>
                    </div>
                    <ProvisionalBadge />
                    <div className="text-[13px] text-[#47596b]">Scaled by {summary.totalPeople} occupants &amp; CPCB 2016 norms</div>
                  </article>

                  <article className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#47596b]">Wet vs. Dry (Latest)</span>
                      <DemoPill isDemo={isDemo} />
                    </div>
                    <div className="portal-kpi-value text-[#17324d]">
                      {summary.latestWetKg} / {summary.latestDryKg} <span className="text-[15px] font-semibold text-[#47596b]">kg</span>
                    </div>
                    <div className="text-[13px] text-[#47596b]">
                      {totalWasteLatest > 0 ? `${wetSharePct}% Wet · ${100 - wetSharePct}% Dry` : 'No collection weights logged yet'}
                    </div>
                  </article>

                  <article className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#47596b]">Per-Person Generation</span>
                      <DemoPill isDemo={isDemo} />
                    </div>
                    <div className="portal-kpi-value text-[#17324d]">
                      {summary.totalPeople > 0 ? Math.round((totalWasteLatest / summary.totalPeople) * 10) / 10 : 0}{' '}
                      <span className="text-[15px] font-semibold text-[#47596b]">kg/p</span>
                    </div>
                    <div className="text-[13px] text-[#47596b]">Normalized monthly waste per campus occupant</div>
                  </article>

                  <article className="p-4 space-y-1 bg-[#fdf6e7]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#8a5a0a]">Waste Localization Rule</span>
                      <DemoPill isDemo={isDemo} />
                    </div>
                    <div className="text-[16px] font-bold text-[#17324d] pt-0.5">Collection Point → Block</div>
                    <div className="text-[13px] text-[#47596b]">Flags &gt;15% weight spikes, trend jumps, or campus total overruns.</div>
                  </article>
                </section>
              )}
            </div>

            {/* Right Trend Chart Panel */}
            <section className="flex-1 min-w-0 card-surface p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="portal-section-title">
                      {division === 'ELECTRICITY' ? 'Electricity' : division === 'WATER' ? 'Water' : 'Waste'} Trend vs.{' '}
                      <TermTip
                        label="Frozen Baseline"
                        tip="Expected value saved when each month was closed — never changes retroactively when you add appliances."
                      />{' '}
                      <span className="text-[13px] font-semibold text-[#47596b]">({unitSuffix})</span>
                    </h2>
                    <p className="text-[13px] text-[#47596b] mt-1">
                      Gray bar = frozen expected value adjusted for calendar events. Colored bar = actual (turns <strong className="text-[#a3342a]">red</strong> on spike).
                    </p>
                  </div>
                  <div className="inline-flex rounded-[2px] border border-[#b8c5d1] bg-[#eef2f5] text-[13px] font-semibold">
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
                        className={`px-3 py-1.5 rounded-[2px] ${
                          normMode === opt.id ? 'bg-[#17324d] text-white' : 'text-[#47596b] hover:text-[#17324d]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {hasUnfrozenChartMonth && (
                  <div className="px-3.5 py-2.5 rounded-[2px] bg-[#fdf6e7] border border-[#e5c98a] text-[13px] text-[#8a5a0a] font-medium">
                    ⚠ One or more chart months are computed from current appliances — adding appliances will change unfrozen months.
                  </div>
                )}
              </div>

              {chartData.length > 0 ? (
                <div className="h-[340px] w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} barGap={-28}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e3e8ed" />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#47596b' }} stroke="#d5dce3" />
                      <YAxis tick={{ fontSize: 12, fill: '#47596b' }} stroke="#d5dce3" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#d5dce3',
                          borderRadius: '2px',
                          fontSize: '13px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '13px' }} />
                      <Bar
                        dataKey="expected"
                        name={`Frozen Baseline (${unitSuffix})`}
                        fill="#d5dce3"
                        fillOpacity={0.75}
                        barSize={42}
                        radius={[2, 2, 0, 0]}
                      />
                      <Bar dataKey="actual" name={`Actual (${unitSuffix})`} barSize={26} radius={[2, 2, 0, 0]}>
                        {chartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.isSpike ? '#a3342a' : baseColor} />
                        ))}
                      </Bar>
                      <Line
                        type="monotone"
                        dataKey="actual"
                        name="Actual Trend"
                        stroke="#0d2236"
                        strokeWidth={2}
                        dot={{ r: 4, fill: '#ffffff', stroke: '#0d2236', strokeWidth: 2 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 rounded-[2px] border border-dashed border-[#b8c5d1] bg-[#f8fafb] flex flex-col items-center justify-center text-center p-6 space-y-3">
                  <BarChart3 className="w-8 h-8 text-[#47596b]" />
                  <div className="text-[15px] font-semibold text-[#17324d]">No monthly bills or Excel rows uploaded yet</div>
                  <Link href="/bills" className="portal-btn-primary">
                    Go to Bills &amp; Excel Upload
                  </Link>
                </div>
              )}
            </section>
          </div>

          {/* Current Month (Provisional) Panel */}
          {summary.roomCount > 0 && (
            <section className="card-surface p-5 flex flex-wrap items-center justify-between gap-4 bg-[#f8fafb]">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Clock className="w-4 h-4 text-[#17324d]" />
                  <span className="text-[14px] font-bold text-[#17324d]">Current Month ({currentMonthLabel}) — Live Expected Projection</span>
                  <ProvisionalBadge />
                  <DemoPill isDemo={isDemo} />
                </div>
                <p className="text-[13px] text-[#47596b]">
                  Live estimate from current rooms &amp; appliances. Once you upload a bill for {currentMonthLabel}, it becomes a{' '}
                  <TermTip
                    label="frozen baseline"
                    tip="A frozen baseline is the expected value saved when a month is closed — adding appliances later never changes past months."
                  />.
                </p>
              </div>
              <div className="flex flex-wrap gap-6 text-[14px] tabular-nums">
                <div>
                  <div className="text-[12px] font-semibold text-[#47596b]">Electricity</div>
                  <div className="font-bold text-[#0c5c42] text-[16px]">{summary.expectedElecKwh.toLocaleString('en-IN')} kWh</div>
                </div>
                <div>
                  <div className="text-[12px] font-semibold text-[#47596b]">Water</div>
                  <div className="font-bold text-[#1c6391] text-[16px]">{summary.expectedWaterKl} kL</div>
                </div>
                <div>
                  <div className="text-[12px] font-semibold text-[#47596b]">Waste</div>
                  <div className="font-bold text-[#8a5a0a] text-[16px]">{summary.expectedWasteKg.toLocaleString('en-IN')} kg</div>
                </div>
              </div>
            </section>
          )}

          {/* Findings + Campus Calendar Below */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* FIX 7: Progressive Disclosure on Finding Cards */}
            <section id="findings-section" className="lg:col-span-8 card-surface p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="portal-section-title">
                    Where Extra {division === 'ELECTRICITY' ? 'Electricity' : division === 'WATER' ? 'Water' : 'Waste'} Happened &amp; Why
                  </h2>
                  <p className="text-[13px] text-[#47596b] mt-0.5">
                    Short plain-English summary upfront — click <strong className="text-[#14222f]">Show all 3 checks</strong> on any card for full auditor evidence.
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-[2px] text-[12px] font-bold ${
                    divisionFindings.length > 0
                      ? 'bg-[#fdf2f2] text-[#a3342a] border border-[#e6b8b4]'
                      : 'bg-[#eaf5f0] text-[#0c5c42] border border-[#b9dccb]'
                  }`}
                >
                  {divisionFindings.length > 0 ? `${divisionFindings.length} Finding(s)` : 'Within Normal Target'}
                </span>
              </div>

              {divisionFindings.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {divisionFindings.map((f) => {
                    const isExpanded = Boolean(expandedFindings[f.id]);
                    const hasThreeChecks = Boolean(f.checkDetails && f.checkDetails.length > 0);
                    return (
                      <article
                        key={f.id}
                        className="rounded-[2px] border border-[#d5dce3] bg-[#f8fafb] p-4 flex flex-col justify-between gap-3.5"
                      >
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[11px] font-bold ${
                                f.confidence === 'HIGH'
                                  ? 'bg-[#eaf5f0] text-[#0c5c42] border border-[#b9dccb]'
                                  : f.confidence === 'MEDIUM'
                                    ? 'bg-[#fdf6e7] text-[#8a5a0a] border border-[#e5c98a]'
                                    : 'bg-[#eef2f5] text-[#47596b] border border-[#d5dce3]'
                              }`}
                            >
                              {f.confidence} CONFIDENCE
                            </span>
                            <DemoPill isDemo={isDemo} />
                          </div>

                          {/* Line 1: Short headline */}
                          <div className="text-[15px] font-bold text-[#17324d]">
                            {f.shortHeadline || `${f.where} — ${f.extraLabel}`}
                          </div>

                          {/* Line 2: One short sentence */}
                          <p className="text-[14px] text-[#14222f] leading-relaxed">
                            <strong>Why:</strong> {f.shortWhy || f.reason}
                          </p>

                          {/* Line 3: Expandable 3-check details */}
                          {hasThreeChecks ? (
                            <div>
                              <button
                                type="button"
                                onClick={() => toggleFindingExpand(f.id)}
                                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#17324d] hover:underline"
                              >
                                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                {isExpanded ? 'Hide 3 checks' : 'Show all 3 checks'}
                              </button>
                              {isExpanded && (
                                <div className="mt-2 p-3 rounded-[2px] bg-white border border-[#d5dce3] space-y-1.5 text-[13px] tabular-nums">
                                  {f.checkDetails!.map((c, idx) => (
                                    <div key={idx} className={c.fired ? 'text-[#14222f] font-medium' : 'text-[#47596b]'}>
                                      {c.fired ? '✓' : '·'} <strong>{c.label}:</strong> {c.detail}{' '}
                                      <span className={c.fired ? 'text-[#a3342a] font-bold' : 'text-[#47596b]'}>
                                        ({c.fired ? 'FIRED' : 'ok'})
                                      </span>
                                    </div>
                                  ))}
                                  <div className="pt-1.5 border-t border-[#e3e8ed] text-[12px] text-[#47596b] font-semibold">
                                    Confidence: {f.confidence} · {f.historyMonths} month{f.historyMonths === 1 ? '' : 's'} history
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-[13px] text-[#47596b]">
                              {f.confidenceReason} · {f.historyMonths} mo history
                            </div>
                          )}

                          {!f.isFrozenBaseline && (
                            <div className="p-2.5 rounded-[2px] bg-[#fdf6e7] border border-[#e5c98a] text-[12px] text-[#8a5a0a] font-medium">
                              ⚠ computed from current appliances — adding appliances will change this month
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-[#e3e8ed] flex items-center justify-between gap-2">
                          <span className="text-[13px] font-bold text-[#0c5c42] tabular-nums">
                            Est. ~{fmtInr(f.estSavingsInr)}/mo
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAssignFix(f)}
                            className="portal-btn-primary inline-flex items-center gap-1.5"
                          >
                            Assign Fix
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : division === 'WASTE' && !hasAnyWasteData ? (
                <div className="p-4 rounded-[2px] bg-[#fdf6e7] border border-[#e5c98a] text-[14px] text-[#8a5a0a] flex items-center gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>No waste data — add collection-point logs or a total campus waste figure.</span>
                </div>
              ) : (
                <div className="p-4 rounded-[2px] bg-[#eaf5f0] border border-[#b9dccb] text-[14px] text-[#0c5c42] flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {summary.roomCount === 0
                      ? 'Add rooms and upload monthly bills or Excel logs to run anomaly checks for this division.'
                      : `No ${division.toLowerCase()} anomalies detected above frozen calendar-adjusted baselines.`}
                  </span>
                </div>
              )}
            </section>

            {/* Campus Calendar Panel */}
            <section id="calendar-panel" className="lg:col-span-4 card-surface p-5 space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#17324d]" />
                  <h2 className="portal-section-title">Campus Calendar Adjustments</h2>
                </div>
                <p className="text-[13px] text-[#47596b]">
                  Holidays lower expected usage; events raise it — scoped to All Campus, a Building, a specific Floor, or a Room.
                </p>
                <form onSubmit={handleAddCalendarEvent} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="month"
                      value={calMonth}
                      onChange={(e) => {
                        const nextMonth = e.target.value;
                        setCalMonth(nextMonth);
                        const parts = nextMonth.split('-').map(Number);
                        if (parts.length === 2 && parts[0] && parts[1]) {
                          const maxDays = new Date(parts[0], parts[1], 0).getDate();
                          setCalDays((prev) => Math.min(prev, maxDays));
                        }
                      }}
                      className="portal-input w-full"
                    />
                    <select
                      value={calType}
                      onChange={(e) => setCalType(e.target.value as 'HOLIDAY' | 'EVENT')}
                      className="portal-input w-full"
                    >
                      <option value="HOLIDAY">Holiday (Lowers)</option>
                      <option value="EVENT">Event (Raises)</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    required
                    value={calTitle}
                    onChange={(e) => setCalTitle(e.target.value)}
                    placeholder="e.g. Diwali Break or Annual Fest"
                    className="w-full portal-input"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        max={daysInSelectedMonth}
                        value={calDays}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setCalDays(Math.max(1, Math.min(daysInSelectedMonth, Number.isFinite(v) ? v : 1)));
                        }}
                        placeholder={`1–${daysInSelectedMonth}`}
                        aria-label={`Adjustment duration in days (max ${daysInSelectedMonth} for selected month)`}
                        className="portal-input w-full tabular-nums pr-14"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[#47596b]">
                        days
                      </span>
                    </div>
                    <select
                      value={calScope}
                      onChange={(e) => setCalScope(e.target.value)}
                      className="portal-input w-full"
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
                  <button type="submit" className="w-full portal-btn-primary">
                    Add Calendar Adjustment
                  </button>
                </form>

                <div className="space-y-2 max-h-56 overflow-y-auto pt-1">
                  {(workspace.calendarEvents || []).length === 0 ? (
                    <div className="text-[13px] text-[#47596b] italic">No holidays or events logged yet.</div>
                  ) : (
                    (workspace.calendarEvents || []).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-2 p-3 rounded-[2px] bg-[#f8fafb] border border-[#d5dce3] text-[13px]"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#17324d] truncate">
                            {ev.title} ({ev.days}d)
                          </div>
                          <div className="text-[#47596b] tabular-nums">
                            {ev.month} · {ev.type} · {ev.scope === 'ALL_CAMPUS' ? 'All Campus' : ev.scope}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteCalendarEvent(ev.id)}
                          aria-label="Remove event"
                          className="text-[#47596b] hover:text-[#a3342a] p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Division-Tailored Normalized Room Table */}
          <section className="card-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="portal-section-title">
                  {division === 'ELECTRICITY'
                    ? 'Buildings & Rooms — Expected Electricity'
                    : division === 'WATER'
                      ? 'Buildings & Rooms — Expected Water'
                      : 'Buildings & Rooms — Expected Waste'}
                </h2>
                <p className="text-[13px] text-[#47596b] mt-0.5 tabular-nums">
                  {summary.buildingCount} buildings · {summary.floorCount} floors · {summary.roomCount} rooms · {summary.totalPeople} people · {summary.totalArea} m²
                </p>
              </div>
              <Link href="/rooms" className="text-[14px] font-semibold text-[#17324d] hover:underline">
                Manage Rooms &amp; Appliances →
              </Link>
            </div>
            {summary.rooms.length > 0 ? (
              <div className="overflow-x-auto border border-[#d5dce3] rounded-[2px]">
                <table className="portal-table">
                  <thead>
                    <tr>
                      <th>Building &amp; Floor</th>
                      <th>Room / Zone</th>
                      <th>People / Area</th>
                      {division === 'ELECTRICITY' && (
                        <>
                          <th>Expected Power</th>
                          <th>Per Person</th>
                          <th>
                            <TermTip label="EUI (kWh/m²)" tip="Energy Use Intensity: electricity used per square metre per month." />
                          </th>
                          <th>Est. Cost / Mo</th>
                        </>
                      )}
                      {division === 'WATER' && (
                        <>
                          <th>
                            <TermTip label="Daily Water (LPCD)" tip="Litres Per Person Per Day — Indian BIS IS 1172 / CPHEEO standard." />
                          </th>
                          <th>Expected Water</th>
                          <th>Tanker Equiv.</th>
                        </>
                      )}
                      {division === 'WASTE' && (
                        <>
                          <th>Expected Waste</th>
                          <th>Per Person / Mo</th>
                          <th>Zone Driver</th>
                        </>
                      )}
                      <th>Benchmark Source</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {summary.rooms.map(({ building, floor, room, stats }) => (
                      <tr key={room.id} className="hover:bg-[#f8fafb]">
                        <td className="text-[#47596b]">
                          {building.name} · {floor.name}
                        </td>
                        <td className="font-semibold text-[#14222f]">{room.name}</td>
                        <td className="text-[#47596b]">
                          {room.people} ppl · {room.areaSqm} m²
                        </td>
                        {division === 'ELECTRICITY' && (
                          <>
                            <td className="font-semibold text-[#14222f]">{stats.kwh.toLocaleString('en-IN')} kWh</td>
                            <td className="font-medium text-[#14222f]">{stats.kwhPerPerson} kWh/p</td>
                            <td className="font-medium text-[#14222f]">{stats.kwhPerSqm} kWh/m²</td>
                            <td className="font-semibold text-[#0c5c42]">
                              {fmtInr(stats.kwh * Number(workspace.college.tariffPerKwh || 8.5))}
                            </td>
                          </>
                        )}
                        {division === 'WATER' && (
                          <>
                            <td className="text-[#14222f]">{stats.waterLitersPerPersonDay} L/person/day</td>
                            <td className="font-semibold text-[#1c6391]">{stats.expectedWaterKl} kL/mo</td>
                            <td className="text-[#47596b]">~{Math.max(1, Math.round(stats.expectedWaterKl / 12))} tankers</td>
                          </>
                        )}
                        {division === 'WASTE' && (
                          <>
                            <td className="font-semibold text-[#8a5a0a]">{stats.expectedWasteKg} kg/mo</td>
                            <td className="text-[#14222f]">{stats.wasteKgPerPersonMo} kg/p</td>
                            <td className="text-[#47596b]">{room.type}</td>
                          </>
                        )}
                        <td className="text-[13px] text-[#47596b] max-w-xs">{stats.benchmarkRef}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-5 rounded-[2px] bg-[#f8fafb] border border-[#d5dce3] text-[14px] text-[#47596b]">
                No buildings or rooms added yet. Open <strong className="text-[#14222f]">Buildings, Floors &amp; Rooms</strong> to craft your real college layout.
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
