import React from 'react';
import { GuideBanner } from '@/components/GuideBanner';

export default function MethodologyPage() {
  return (
    <div className="space-y-6">
      <div>
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-1">
          Home Overview / <span className="text-slate-800 font-semibold">How It Works &amp; Math</span>
        </nav>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">How It Works &amp; Plain-English Math</h1>
        <p className="text-sm text-slate-600">Every calculation in CampusAudit OS is open, simple, and verifiable by any college auditor.</p>
      </div>

      <GuideBanner text="No black-box AI guesses! Below are the exact everyday formulas used to calculate your expected electricity units, detect hidden EB fines, and prove savings." />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <article className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
          <h2 className="text-sm font-bold text-slate-900">1. Appliance Power Formula</h2>
          <p className="text-slate-600 leading-relaxed">For every appliance you add to a room, we calculate monthly electricity units (kWh) as:</p>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-800">
            Monthly kWh = (Watts × Qty × Hours/Day × Days/Month × Duty Factor) ÷ 1,000
          </div>
          <p className="text-slate-600">Usage frequency templates (like Regular Classroom or Full-Day Lab) auto-fill Hours/Day and Days/Month so setup takes seconds.</p>
        </article>

        <article className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
          <h2 className="text-sm font-bold text-slate-900">2. Avoidable Electricity Board Fines</h2>
          <p className="text-slate-600 leading-relaxed">Indian state electricity boards (TANGEDCO, BESCOM, MSEDCL) charge monthly fines when Power Factor drops below 0.90 or Peak Demand exceeds Sanctioned Load.</p>
        </article>

        <article className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
          <h2 className="text-sm font-bold text-slate-900">3. Waste Spike Detection (&gt;12% Rule)</h2>
          <p className="text-slate-600 leading-relaxed">On your Home Overview chart, any month where actual usage climbs more than 12% above your expected target turns red so you can inspect that block immediately.</p>
        </article>

        <article className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
          <h2 className="text-sm font-bold text-slate-900">4. Ready for Future Live Sensors</h2>
          <p className="text-slate-600 leading-relaxed">Right now, the software works 100% with zero hardware using your real rooms, scanned bills, and Excel sheets. After the hackathon, live ESP32 sensors can push JSON packets straight to <code>/api/hardware/ingest</code>.</p>
        </article>
      </div>
    </div>
  );
}
