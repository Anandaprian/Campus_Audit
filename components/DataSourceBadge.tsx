'use client';

import React from 'react';

const BADGE_STYLES: Record<string, string> = {
  'REAL SENSOR': 'bg-emerald-100 text-emerald-800 border-emerald-300',
  'SCANNED BILL': 'bg-blue-100 text-blue-800 border-blue-300',
  'WHATSAPP LOG': 'bg-green-100 text-green-800 border-green-300',
  'UPLOADED CSV': 'bg-indigo-100 text-indigo-800 border-indigo-300',
  'SIMULATED METER DATA': 'bg-amber-100 text-amber-900 border-amber-300',
  'SYNTHETIC BASELINE': 'bg-slate-100 text-slate-700 border-slate-300',
  'ESTIMATED BENCHMARK': 'bg-purple-100 text-purple-800 border-purple-300',
};

export function DataSourceBadge({ source }: { source: string }) {
  const normalized = source.replace(/^\[|\]$/g, '');
  const style = BADGE_STYLES[normalized] ?? 'bg-slate-100 text-slate-700 border-slate-300';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide border ${style}`}
    >
      [{normalized}]
    </span>
  );
}
