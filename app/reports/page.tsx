'use client';

import React from 'react';
import { Download, Printer } from 'lucide-react';
import { GuideBanner } from '@/components/GuideBanner';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { fmtInr, getCampusSummary } from '@/lib/catalog';

export default function ReportsPage() {
  const { mode, workspace, loading, showToast } = useWorkspace();

  if (loading || !workspace) {
    return <div className="p-6 text-sm text-slate-500">Loading audit report...</div>;
  }

  const summary = getCampusSummary(workspace);
  const kwhPerPerson =
    summary.totalPeople > 0 ? Math.round((summary.expectedElecKwh / summary.totalPeople) * 10) / 10 : 0;
  const kwhPerSqm = summary.totalArea > 0 ? Math.round((summary.expectedElecKwh / summary.totalArea) * 10) / 10 : 0;

  function exportBackup() {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'campus-audit-backup.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded campus-audit-backup.json.');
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
            Print-ready summary of your campus inventory, normalized benchmarks, before-and-after conservation log, and audit assumptions.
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
            onClick={exportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export Backup (.json)
          </button>
        </div>
      </div>

      <GuideBanner text="This report formats your buildings, normalized intensity (per person & per m²), scanned bills, and verified before-and-after conservation log with assumptions for Principal sign-off or NAAC Criterion 7." />

      <article className="card-surface rounded-xl p-6 space-y-6">
        <div className="border-b border-slate-200 pb-4 flex flex-wrap justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              NAAC Criterion 7 · Energy, Water &amp; Waste Audit Pack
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
              Mode: <strong>{mode === 'DEMO' ? 'Demo Practice Data' : 'Real Campus Data'}</strong>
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
            <div className="text-emerald-700">Verified Savings</div>
            <div className="text-lg font-bold text-emerald-800">{fmtInr(summary.verifiedSavings)}/mo</div>
            <div className="text-[11px] text-emerald-700">{fmtInr(summary.verifiedSavings * 12)}/year</div>
          </div>
        </div>

        {/* Before-and-After Conservation Log with Assumptions */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">
            Before-and-After Conservation Log &amp; Audit Assumptions
          </h3>
          {workspace.tasks.length > 0 ? (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-2.5">Action &amp; Room</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Before → After</th>
                    <th className="p-2.5">Savings / Mo</th>
                    <th className="p-2.5">Audit Assumptions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {workspace.tasks.map((t) => {
                    const u = t.unit || (t.resource === 'WATER' ? 'kL/mo' : 'kWh/mo');
                    const drop =
                      t.beforeValue && typeof t.afterValue === 'number'
                        ? ` (${Math.round(((t.beforeValue - t.afterValue) / t.beforeValue) * 100)}% drop)`
                        : '';
                    return (
                      <tr key={t.id}>
                        <td className="p-2.5">
                          <div className="font-semibold text-slate-900">{t.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {t.roomName} · {t.owner}
                          </div>
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              t.status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {t.status}
                          </span>
                        </td>
                        <td className="p-2.5 font-medium text-slate-800">
                          {t.beforeValue ? `${t.beforeValue} ${u}` : '—'} →{' '}
                          {typeof t.afterValue === 'number' ? `${t.afterValue} ${u}` : 'Pending'}
                          <span className="text-emerald-700 font-semibold">{drop}</span>
                        </td>
                        <td className="p-2.5 font-semibold text-emerald-700">{fmtInr(t.monthlySavingsInr)}</td>
                        <td className="p-2.5 text-slate-600 max-w-xs">{t.assumptions || 'Standard campus tariff baseline.'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
              No conservation tasks recorded yet.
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
              {summary.totalPeople} campus occupants.
            </li>
            <li>
              <strong>7.1.5 (Green Campus &amp; Verified Savings):</strong>{' '}
              {workspace.tasks.filter((t) => t.status === 'VERIFIED').length} verified conservation measures delivering{' '}
              {fmtInr(summary.verifiedSavings * 12)}/year estimated savings with documented before-and-after assumptions.
            </li>
          </ul>
        </div>
      </article>
    </div>
  );
}
