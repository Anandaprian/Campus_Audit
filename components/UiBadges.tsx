'use client';

import React, { useState } from 'react';
import {
  Activity,
  Cpu,
  FileSpreadsheet,
  HelpCircle,
  MessageCircle,
  ReceiptText,
  Sparkles,
} from 'lucide-react';
import { DATA_SOURCE_LABELS, type DataSource } from '@/lib/catalog';

const SOURCE_META: Record<
  DataSource,
  { className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  SCANNED_BILL: {
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    icon: ReceiptText,
  },
  UPLOADED_CSV: {
    className: 'border-sky-200 bg-sky-50 text-sky-700',
    icon: FileSpreadsheet,
  },
  WHATSAPP_LOG: {
    className: 'border-teal-200 bg-teal-50 text-teal-700',
    icon: MessageCircle,
  },
  REAL_SENSOR: {
    className: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    icon: Cpu,
  },
  SIMULATED: {
    className: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: Activity,
  },
  ESTIMATED_BENCHMARK: {
    className: 'border-slate-200 bg-slate-100 text-slate-600',
    icon: Sparkles,
  },
};

export function DataSourceBadge({ source }: { source: DataSource }) {
  const meta = SOURCE_META[source];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${meta.className}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {DATA_SOURCE_LABELS[source]}
    </span>
  );
}

const METRIC_HELP: Record<string, string> = {
  EUI: 'Energy Use Intensity (kWh per m²/month). Lower is more efficient.',
  LPCD: 'Liters Per Capita Per Day. Target is ~25L for classrooms/labs and ~135L for hostels.',
  PF: 'Power Factor (0 to 1). Below 0.90 triggers EB utility fines; keep it at 0.95 or higher.',
  KVA: 'Maximum Demand against your sanctioned load. Staying under 95% avoids peak penalties.',
  DIVERSION: 'Share of routine waste kept out of landfill (Dry ÷ Total Wet + Dry).',
};

export function MetricTooltip({
  metric,
  label,
}: {
  metric: keyof typeof METRIC_HELP;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center gap-1">
      {label && <span>{label}</span>}
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Explain ${metric}`}
        className="text-slate-400 transition hover:text-emerald-600"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span className="absolute bottom-full left-1/2 z-40 mb-1.5 w-56 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-2 text-[11px] font-normal leading-snug text-white shadow-lg">
          {METRIC_HELP[metric]}
        </span>
      )}
    </span>
  );
}
