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
    return <div className="p-6 text-[14px] text-[#47596b]">Loading audit report...</div>;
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <nav aria-label="Breadcrumb" className="text-[13px] text-[#47596b] mb-1">
            Home Overview / <span className="text-[#17324d] font-semibold">Audit &amp; NAAC Reports</span>
          </nav>
          <h1 className="portal-page-title">Audit &amp; NAAC Criterion 7 Report</h1>
          <p className="text-[14px] text-[#47596b] mt-1">
            Download a NAAC-ready audit pack or verify numbers from raw data.
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="portal-btn-primary inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={exportRawCsvs}
            className="portal-btn-secondary inline-flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download Raw Audit Data (CSV)
          </button>
          <button
            type="button"
            onClick={exportBackup}
            className="portal-btn-secondary inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export Backup (.json)
          </button>
        </div>
      </div>

      <GuideBanner text="Every verified task displays Raw change, Normalized change (adjusted for occupancy), Occupancy/calendar effect, and Estimated monthly savings [ESTIMATE]. Download Raw Audit Data (CSV) to hand auditors 4 clean spreadsheets." />

      <article className="card-surface p-6 space-y-6">
        <div className="border-b border-[#d5dce3] pb-4 flex flex-wrap justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[13px] font-bold tracking-wider text-[#0c5c42]">
                NAAC Criterion 7 · Energy, Water &amp; Waste Audit Pack
              </span>
              {isDemo && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] bg-[#fdf6e7] text-[#8a5a0a] border border-[#e5c98a] text-[12px] font-bold tracking-wide">
                  [DEMO DATA]
                </span>
              )}
            </div>
            <h2 className="text-[22px] font-bold text-[#17324d] mt-1">
              {workspace.college.name || 'Unnamed College (Set Name in Home Overview)'}
            </h2>
            <div className="text-[14px] text-[#47596b] mt-0.5">
              {workspace.college.city || 'Location not set'} · Tariff: ₹{workspace.college.tariffPerKwh}/kWh · Sanctioned Load:{' '}
              {workspace.college.sanctionedLoadKva} kVA
            </div>
          </div>
          <div className="text-[13px] text-[#47596b] sm:text-right space-y-0.5">
            <div>
              Mode: <strong className="text-[#14222f]">{isDemo ? 'Demo Practice Data (Synthetic)' : 'Real Campus Data'}</strong>
            </div>
            <div className="tabular-nums">Generated: {new Date().toISOString().slice(0, 10)}</div>
          </div>
        </div>

        {/* 4 summary figures in a single divided row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#d5dce3] rounded-[2px] divide-y sm:divide-y-0 sm:divide-x divide-[#d5dce3] bg-white tabular-nums">
          <div className="p-4">
            <div className="text-[13px] text-[#47596b] font-medium">Audited Spaces</div>
            <div className="portal-kpi-value text-[#17324d] mt-1">
              {summary.buildingCount} Bldgs / {summary.roomCount} Rooms
            </div>
            <div className="text-[13px] text-[#47596b] mt-1">
              {summary.totalPeople} people · {summary.totalArea} m²
            </div>
          </div>
          <div className="p-4">
            <div className="text-[13px] text-[#47596b] font-medium">Normalized Intensity</div>
            <div className="portal-kpi-value text-[#17324d] mt-1">{kwhPerPerson} kWh/p</div>
            <div className="text-[13px] text-[#47596b] mt-1">{kwhPerSqm} kWh/m² per month</div>
          </div>
          <div className="p-4">
            <div className="text-[13px] text-[#47596b] font-medium">Expected Monthly Units</div>
            <div className="portal-kpi-value text-[#17324d] mt-1">{summary.expectedElecKwh.toLocaleString('en-IN')} kWh</div>
            <div className="text-[13px] text-[#47596b] mt-1">{summary.connectedKw} kW connected load</div>
          </div>
          <div className="p-4 bg-[#f4faf7]">
            <div className="text-[13px] text-[#0c5c42] font-semibold">Est. Verified Savings [ESTIMATE]</div>
            <div className="portal-kpi-value text-[#0c5c42] mt-1">{fmtInr(summary.verifiedSavings)}/mo</div>
            <div className="text-[13px] text-[#0c5c42] mt-1">{fmtInr(summary.verifiedSavings * 12)}/year</div>
          </div>
        </div>

        {/* FIX 1.3: Before-and-After Conservation Log with 3-Row M&V Breakdown */}
        <div className="space-y-3">
          <h3 className="portal-section-title">
            Before-and-After Conservation Log (M&amp;V Breakdown)
          </h3>
          {workspace.tasks.length > 0 ? (
            <div className="overflow-x-auto border border-[#d5dce3] rounded-[2px]">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Action &amp; Room</th>
                    <th>Verification</th>
                    <th>
                      <TermTip
                        label="Before-and-After Proof (M&V)"
                        tip="Shows Raw change, Normalized change per person, and the Occupancy/calendar effect."
                      />
                    </th>
                    <th>Estimated Monthly Savings [ESTIMATE]</th>
                    <th>Audit Assumptions</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {workspace.tasks.map((t) => {
                    const mv = computeTaskMV(workspace, t);
                    const badgeClass =
                      mv.verificationLabel === 'VERIFIED (self-reported)'
                        ? 'bg-[#eaf5f0] text-[#0c5c42] border border-[#b9dccb]'
                        : mv.verificationLabel === 'MANUAL RECORD'
                          ? 'bg-[#edf5fa] text-[#1c6391] border border-[#bdd7e8]'
                          : 'bg-[#fdf6e7] text-[#8a5a0a] border border-[#e5c98a]';

                    return (
                      <tr key={t.id}>
                        <td>
                          <div className="font-semibold text-[#14222f]">{t.title}</div>
                          <div className="text-[13px] text-[#47596b] mt-0.5">
                            {t.roomName} · {t.owner}
                          </div>
                        </td>
                        <td>
                          <span className={`inline-block px-2 py-0.5 rounded-[2px] text-[12px] font-semibold ${badgeClass}`}>
                            {mv.verificationLabel}
                          </span>
                          <div className="text-[13px] text-[#47596b] mt-1">
                            Audited by: <strong className="text-[#14222f]">{t.signedBy || 'Not yet signed'}</strong>
                          </div>
                          {t.evidenceFile && (
                            <div className="text-[12px] text-[#47596b] mt-0.5">📎 {t.evidenceFile}</div>
                          )}
                          {mv.isShortWindow && (
                            <div className="text-[12px] text-[#8a5a0a] font-semibold mt-1">Short window (&lt;2 mo)</div>
                          )}
                        </td>
                        <td className="text-[#14222f] space-y-1">
                          {mv.isComputedFromLogs ? (
                            <>
                              <div>
                                <strong>Raw change:</strong>{' '}
                                <span className={(mv.rawPct ?? 0) <= 0 ? 'text-[#0c5c42] font-bold' : 'text-[#a3342a] font-bold'}>
                                  {mv.rawPct != null ? `${mv.rawPct > 0 ? '+' : ''}${mv.rawPct}%` : '—'}
                                </span>{' '}
                                ({mv.avgRawBefore} → {mv.avgRawAfter} {mv.unit})
                              </div>
                              <div>
                                <strong>Normalized change:</strong>{' '}
                                <span className={(mv.normPct ?? 0) <= 0 ? 'text-[#0c5c42] font-bold' : 'text-[#a3342a] font-bold'}>
                                  {mv.normPct != null ? `${mv.normPct > 0 ? '+' : ''}${mv.normPct}%` : '—'}
                                </span>
                              </div>
                              <div>
                                <strong>Occupancy / calendar effect:</strong>{' '}
                                {mv.occupancyEffectPct != null ? `${mv.occupancyEffectPct > 0 ? '+' : ''}${mv.occupancyEffectPct}%` : '0%'}
                              </div>
                            </>
                          ) : (
                            <div className="text-[#47596b]">
                              {t.beforeValue ? `${t.beforeValue} ${mv.unit}` : '—'} →{' '}
                              {typeof t.afterValue === 'number' ? `${t.afterValue} ${mv.unit}` : 'Pending'}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="font-semibold text-[#0c5c42]">{fmtInr(mv.estimatedMonthlySavingsInr)}/mo [ESTIMATE]</div>
                          <div className="text-[12px] text-[#47596b] mt-0.5">
                            Estimated at flat ₹{mv.tariffUsed}/{t.resource === 'ELECTRICITY' ? 'kWh' : 'unit'} — not a utility bill guarantee
                          </div>
                        </td>
                        <td className="text-[#47596b] max-w-xs">{t.assumptions || 'Standard campus tariff baseline.'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 rounded-[2px] border border-dashed border-[#b8c5d1] bg-[#f3f5f7] text-center space-y-2.5">
              <div className="text-[15px] font-bold text-[#17324d]">No reports yet.</div>
              <p className="text-[14px] text-[#47596b]">Add a finding and verify a fix to generate a complete audit report.</p>
              <Link href="/tasks" className="portal-btn-primary inline-flex items-center gap-1.5">
                Go to Tasks →
              </Link>
            </div>
          )}
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#d5dce3]">
          <h3 className="portal-section-title">NAAC Criterion 7 Checklist</h3>
          <ul className="text-[14px] text-[#14222f] space-y-2 list-disc pl-5">
            <li>
              <strong className="text-[#17324d]">7.1.2 (Energy Conservation):</strong> {summary.totalAppliances} campus appliances inventoried across{' '}
              {summary.roomCount} rooms ({summary.expectedElecKwh.toLocaleString('en-IN')} kWh/mo modeled baseline · {kwhPerPerson} kWh/person · {kwhPerSqm} kWh/m²).
            </li>
            <li>
              <strong className="text-[#17324d]">7.1.4 (Water Conservation — Supply LPCD):</strong> Estimated normal demand {summary.expectedWaterKl} kL/mo across{' '}
              {summary.totalPeople} campus occupants (IS 1172 / CPHEEO tank-input supply norms; STP/rainwater reported as tanker displacement % when borewell/municipal supply is unmetered).
            </li>
            <li>
              <strong className="text-[#17324d]">7.1.5 (Green Campus &amp; M&amp;V Savings):</strong>{' '}
              {workspace.tasks.filter((t) => computeTaskMV(workspace, t).verificationLabel === 'VERIFIED (self-reported)').length} log-verified conservation measures delivering{' '}
              {fmtInr(summary.verifiedSavings * 12)}/year estimated savings (flat-tariff estimate, not a utility bill guarantee).
            </li>
          </ul>
        </div>

        {/* Physical Inspection & Utility Proof Summary */}
        <div className="space-y-3 pt-4 border-t border-[#d5dce3]">
          <h3 className="portal-section-title">
            Physical Inspections, Disposal Routes &amp; Primary Proof
          </h3>
          <p className="text-[13px] text-[#47596b]">
            Waste disposal routes are recorded directly from college records — dry vs. wet percentage is labeled as <strong>Dry Waste Share</strong>, not inferred landfill diversion. Anomaly confidence reflects <strong>multiple baseline agreement</strong> (complementary baselines sharing the same reading).
          </p>
          {(workspace.inspectionLogs || []).length > 0 ? (
            <div className="overflow-x-auto border border-[#d5dce3] rounded-[2px]">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Location &amp; Utility</th>
                    <th>Inspector</th>
                    <th>Physical Finding &amp; Action</th>
                    <th>Proof File</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {(workspace.inspectionLogs || []).map((ins) => (
                    <tr key={ins.id}>
                      <td className="whitespace-nowrap">{ins.date}</td>
                      <td className="font-semibold text-[#14222f]">
                        {ins.location} <span className="text-[#47596b] font-normal">({ins.resource})</span>
                      </td>
                      <td>{ins.inspector}</td>
                      <td>
                        {ins.finding} — <span className="text-[#47596b]">{ins.actionTaken}</span>
                      </td>
                      <td className="text-[13px] text-[#47596b]">{ins.evidenceFile ? `📎 ${ins.evidenceFile}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-[14px] text-[#47596b] italic">No physical inspections logged yet. Add them on the Repairs &amp; Before/After page.</div>
          )}
        </div>
      </article>
    </div>
  );
}
