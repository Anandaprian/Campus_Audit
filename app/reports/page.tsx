'use client';

import React from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import Link from 'next/link';
import { GuideBanner } from '@/components/GuideBanner';
import { TermTip } from '@/components/TermTip';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { computeTaskMV, fmtInr, getCampusSummary } from '@/lib/catalog';

function csvEscape(val: unknown): string {
  const s = val == null ? '' : String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { mode, workspace, loading, showToast } = useWorkspace();

  if (loading || !workspace) {
    return <div className="p-6 text-sm text-slate-500">Loading audit report...</div>;
  }

  const isDemo = mode === 'DEMO';
  const isSynthetic = Boolean(workspace.isSynthetic ?? isDemo);
  const summary = getCampusSummary(workspace);
  const kwhPerPerson =
    summary.totalPeople > 0 ? Math.round((summary.expectedElecKwh / summary.totalPeople) * 10) / 10 : 0;
  const kwhPerSqm = summary.totalArea > 0 ? Math.round((summary.expectedElecKwh / summary.totalArea) * 10) / 10 : 0;

  function exportBackup() {
    triggerDownload('campus-audit-backup.json', JSON.stringify(workspace, null, 2), 'application/json');
    showToast('Downloaded campus-audit-backup.json.');
  }

  // FIX 2.6: Export 4 raw audit CSVs with headers, ISO dates, and is_synthetic column
  function exportRawCsvs() {
    if (!workspace) return;

    const logsCsv = toCsv(
      ['period_month', 'room_name', 'elec_kwh', 'water_kl', 'waste_wet_kg', 'waste_dry_kg', 'source', 'created_at', 'updated_at', 'is_synthetic'],
      workspace.monthlyLogs.map((l) => [
        l.month,
        l.roomName,
        l.elecKwh,
        l.waterKl,
        l.wasteWetKg,
        l.wasteDryKg,
        l.source,
        l.createdAt || '',
        l.updatedAt || '',
        isSynthetic,
      ])
    );

    const baselinesCsv = toCsv(
      [
        'room_id',
        'room_name',
        'period_month',
        'expected_elec_kwh',
        'expected_water_kl',
        'expected_waste_kg',
        'tariff_snapshot',
        'occupancy_snapshot',
        'operating_days_snapshot',
        'frozen_at',
        'is_synthetic',
      ],
      (workspace.monthlyBaselines || []).map((b) => [
        b.roomId,
        b.roomName,
        b.periodMonth,
        b.expectedElecKwh,
        b.expectedWaterKl,
        b.expectedWasteKg,
        b.tariffSnapshot,
        b.occupancySnapshot,
        b.operatingDaysSnapshot,
        b.frozenAt,
        isSynthetic,
      ])
    );

    const tasksCsv = toCsv(
      [
        'task_id',
        'room_name',
        'resource',
        'title',
        'owner',
        'verification_label',
        'baseline_months',
        'post_months',
        'raw_change_pct',
        'normalized_change_pct',
        'occupancy_effect_pct',
        'estimated_monthly_savings_inr',
        'signed_by',
        'created_at',
        'updated_at',
        'is_synthetic',
      ],
      workspace.tasks.map((t) => {
        const mv = computeTaskMV(workspace, t);
        return [
          t.id,
          t.roomName,
          t.resource,
          t.title,
          t.owner,
          mv.verificationLabel,
          mv.baselineMonths.join(';'),
          mv.postMonths.join(';'),
          mv.rawPct ?? '',
          mv.normPct ?? '',
          mv.occupancyEffectPct ?? '',
          mv.estimatedMonthlySavingsInr,
          t.signedBy,
          t.createdAt || '',
          t.updatedAt || '',
          isSynthetic,
        ];
      })
    );

    const calendarCsv = toCsv(
      ['event_id', 'period_month', 'type', 'title', 'days', 'scope', 'created_at', 'updated_at', 'is_synthetic'],
      (workspace.calendarEvents || []).map((c) => [
        c.id,
        c.month,
        c.type,
        c.title,
        c.days,
        c.scope,
        c.createdAt || '',
        c.updatedAt || '',
        isSynthetic,
      ])
    );

    triggerDownload('utility_logs.csv', logsCsv, 'text/csv;charset=utf-8');
    setTimeout(() => triggerDownload('monthly_baselines.csv', baselinesCsv, 'text/csv;charset=utf-8'), 150);
    setTimeout(() => triggerDownload('conservation_tasks.csv', tasksCsv, 'text/csv;charset=utf-8'), 300);
    const inspectionsCsv = toCsv(
      ['inspection_id', 'date', 'location', 'resource', 'inspector', 'finding', 'action_taken', 'evidence_file', 'is_synthetic'],
      (workspace.inspectionLogs || []).map((ins) => [
        ins.id,
        ins.date,
        ins.location,
        ins.resource,
        ins.inspector,
        ins.finding,
        ins.actionTaken,
        ins.evidenceFile || '',
        isSynthetic,
      ])
    );

    setTimeout(() => triggerDownload('calendar_events.csv', calendarCsv, 'text/csv;charset=utf-8'), 450);
    setTimeout(() => triggerDownload('inspection_logs.csv', inspectionsCsv, 'text/csv;charset=utf-8'), 600);

    showToast('Downloaded 5 raw audit CSV files (logs, baselines, tasks, calendar, physical inspections).');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-1">
            Home Overview / <span className="text-slate-800 font-semibold">Audit &amp; NAAC Reports</span>
          </nav>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Audit &amp; NAAC Criterion 7 Report</h1>
          <p className="text-sm text-slate-600">
            Download a NAAC-ready audit pack or verify numbers from raw data.
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0b1220] hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={exportRawCsvs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Download Raw Audit Data (CSV)
          </button>
          <button
            type="button"
            onClick={exportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export Backup (.json)
          </button>
        </div>
      </div>

      <GuideBanner text="Every verified task displays Raw change, Normalized change (adjusted for occupancy), Occupancy/calendar effect, and Estimated monthly savings [ESTIMATE]. Download Raw Audit Data (CSV) to hand auditors 4 clean spreadsheets." />

      <article className="card-surface rounded-xl p-6 space-y-6">
        <div className="border-b border-slate-200 pb-4 flex flex-wrap justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                NAAC Criterion 7 · Energy, Water &amp; Waste Audit Pack
              </span>
              {isDemo && (
                <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300 text-[10px] font-extrabold tracking-wide">
                  [DEMO DATA]
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              {workspace.college.name || 'Unnamed College (Set Name in Home Overview)'}
            </h2>
            <div className="text-xs text-slate-600">
              {workspace.college.city || 'Location not set'} · Tariff: ₹{workspace.college.tariffPerKwh}/kWh · Sanctioned Load:{' '}
              {workspace.college.sanctionedLoadKva} kVA
            </div>
          </div>
          <div className="text-xs text-slate-500 text-right">
            <div>
              Mode: <strong>{isDemo ? 'Demo Practice Data (Synthetic)' : 'Real Campus Data'}</strong>
            </div>
            <div>Generated: {new Date().toISOString().slice(0, 10)}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs tabular-nums">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">Audited Spaces</div>
            <div className="text-lg font-bold text-slate-900">
              {summary.buildingCount} Bldgs / {summary.roomCount} Rooms
            </div>
            <div className="text-[11px] text-slate-500">
              {summary.totalPeople} people · {summary.totalArea} m²
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">Normalized Intensity</div>
            <div className="text-lg font-bold text-slate-900">{kwhPerPerson} kWh/p</div>
            <div className="text-[11px] text-slate-500">{kwhPerSqm} kWh/m² per month</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">Expected Monthly Units</div>
            <div className="text-lg font-bold text-slate-900">{summary.expectedElecKwh.toLocaleString('en-IN')} kWh</div>
            <div className="text-[11px] text-slate-500">{summary.connectedKw} kW connected load</div>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
            <div className="text-emerald-700">Est. Verified Savings [ESTIMATE]</div>
            <div className="text-lg font-bold text-emerald-800">{fmtInr(summary.verifiedSavings)}/mo</div>
            <div className="text-[11px] text-emerald-700">{fmtInr(summary.verifiedSavings * 12)}/year</div>
          </div>
        </div>

        {/* FIX 1.3: Before-and-After Conservation Log with 3-Row M&V Breakdown */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">
            Before-and-After Conservation Log (M&amp;V Breakdown)
          </h3>
          {workspace.tasks.length > 0 ? (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-2.5">Action &amp; Room</th>
                    <th className="p-2.5">Verification</th>
                    <th className="p-2.5"><TermTip label="Before-and-After Proof (M&V)" tip="Shows Raw change, Normalized change per person, and the Occupancy/calendar effect." /></th>
                    <th className="p-2.5">Estimated Monthly Savings [ESTIMATE]</th>
                    <th className="p-2.5">Audit Assumptions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {workspace.tasks.map((t) => {
                    const mv = computeTaskMV(workspace, t);
                    const badgeClass =
                      mv.verificationLabel === 'VERIFIED (self-reported)'
                        ? 'bg-emerald-100 text-emerald-800'
                        : mv.verificationLabel === 'MANUAL RECORD'
                          ? 'bg-sky-100 text-sky-900'
                          : 'bg-amber-100 text-amber-900';

                    return (
                      <tr key={t.id}>
                        <td className="p-2.5">
                          <div className="font-semibold text-slate-900">{t.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {t.roomName} · {t.owner}
                          </div>
                        </td>
                        <td className="p-2.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badgeClass}`}>
                            {mv.verificationLabel}
                          </span>
                          <div className="text-[10px] text-slate-600 mt-1">
                            Audited by: <strong>{t.signedBy || 'Not yet signed'}</strong>
                          </div>
                          {t.evidenceFile && (
                            <div className="text-[10px] text-slate-500">📎 {t.evidenceFile}</div>
                          )}
                          {mv.isShortWindow && (
                            <div className="text-[10px] text-amber-800 font-semibold mt-1">Short window (&lt;2 mo)</div>
                          )}
                        </td>
                        <td className="p-2.5 text-slate-800 space-y-0.5">
                          {mv.isComputedFromLogs ? (
                            <>
                              <div>
                                <strong>Raw change:</strong>{' '}
                                <span className={(mv.rawPct ?? 0) <= 0 ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'}>
                                  {mv.rawPct != null ? `${mv.rawPct > 0 ? '+' : ''}${mv.rawPct}%` : '—'}
                                </span>{' '}
                                ({mv.avgRawBefore} → {mv.avgRawAfter} {mv.unit})
                              </div>
                              <div>
                                <strong>Normalized change:</strong>{' '}
                                <span className={(mv.normPct ?? 0) <= 0 ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'}>
                                  {mv.normPct != null ? `${mv.normPct > 0 ? '+' : ''}${mv.normPct}%` : '—'}
                                </span>
                              </div>
                              <div>
                                <strong>Occupancy / calendar effect:</strong>{' '}
                                {mv.occupancyEffectPct != null ? `${mv.occupancyEffectPct > 0 ? '+' : ''}${mv.occupancyEffectPct}%` : '0%'}
                              </div>
                            </>
                          ) : (
                            <div className="text-slate-600">
                              {t.beforeValue ? `${t.beforeValue} ${mv.unit}` : '—'} →{' '}
                              {typeof t.afterValue === 'number' ? `${t.afterValue} ${mv.unit}` : 'Pending'}
                            </div>
                          )}
                        </td>
                        <td className="p-2.5">
                          <div className="font-semibold text-emerald-700">{fmtInr(mv.estimatedMonthlySavingsInr)}/mo [ESTIMATE]</div>
                          <div className="text-[10px] text-slate-500">
                            Estimated at flat ₹{mv.tariffUsed}/{t.resource === 'ELECTRICITY' ? 'kWh' : 'unit'} — not a utility bill guarantee
                          </div>
                        </td>
                        <td className="p-2.5 text-slate-600 max-w-xs">{t.assumptions || 'Standard campus tariff baseline.'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
              <div className="text-sm font-bold text-slate-900">No reports yet.</div>
              <p className="text-xs text-slate-600">Add a finding and verify a fix to generate a complete audit report.</p>
              <Link href="/tasks" className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                Go to Tasks →
              </Link>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-900">NAAC Criterion 7 Checklist</h3>
          <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-5">
            <li>
              <strong>7.1.2 (Energy Conservation):</strong> {summary.totalAppliances} campus appliances inventoried across{' '}
              {summary.roomCount} rooms ({summary.expectedElecKwh.toLocaleString('en-IN')} kWh/mo modeled baseline · {kwhPerPerson} kWh/person · {kwhPerSqm} kWh/m²).
            </li>
            <li>
              <strong>7.1.4 (Water Conservation):</strong> Estimated normal demand {summary.expectedWaterKl} kL/mo across{' '}
              {summary.totalPeople} campus occupants (IS 1172 / CPHEEO norms).
            </li>
            <li>
              <strong>7.1.5 (Green Campus &amp; M&amp;V Savings):</strong>{' '}
              {workspace.tasks.filter((t) => computeTaskMV(workspace, t).verificationLabel === 'VERIFIED (self-reported)').length} log-verified conservation measures delivering{' '}
              {fmtInr(summary.verifiedSavings * 12)}/year estimated savings (flat-tariff estimate, not a utility bill guarantee).
            </li>
          </ul>
        </div>
        {/* Physical Inspection & Utility Proof Summary */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Physical Inspections, Disposal Routes &amp; Primary Proof
          </h3>
          <p className="text-[11px] text-slate-500">
            Waste disposal routes are recorded directly from college records — CampusAudit OS does not claim an inferred landfill diversion percentage.
          </p>
          {(workspace.inspectionLogs || []).length > 0 ? (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b text-slate-600">
                  <tr>
                    <th className="p-2">Date</th>
                    <th className="p-2">Location &amp; Utility</th>
                    <th className="p-2">Inspector</th>
                    <th className="p-2">Physical Finding &amp; Action</th>
                    <th className="p-2">Proof File</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(workspace.inspectionLogs || []).map((ins) => (
                    <tr key={ins.id}>
                      <td className="p-2 whitespace-nowrap">{ins.date}</td>
                      <td className="p-2 font-semibold">{ins.location} <span className="text-slate-500 font-normal">({ins.resource})</span></td>
                      <td className="p-2">{ins.inspector}</td>
                      <td className="p-2">{ins.finding} — <span className="text-slate-600">{ins.actionTaken}</span></td>
                      <td className="p-2 text-[11px] text-slate-600">{ins.evidenceFile ? `📎 ${ins.evidenceFile}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-xs text-slate-500 italic">No physical inspections logged yet. Add them on the Repairs &amp; Before/After page.</div>
          )}
        </div>
      </article>
    </div>
  );
}
