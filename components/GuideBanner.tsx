'use client';

import React from 'react';
import { Info } from 'lucide-react';

export function GuideBanner({ text }: { text: string }) {
  return (
    <div className="px-4 py-3 rounded-[2px] bg-[#eef2f5] border border-[var(--border)] border-l-[3px] border-l-[var(--navy)] text-[14px] text-[var(--text)] flex items-start gap-2.5 print:hidden">
      <Info className="w-4 h-4 text-[var(--navy)] shrink-0 mt-0.5" />
      <span>
        <strong className="text-[var(--navy)]">What this page does:</strong> {text}
      </span>
    </div>
  );
}
