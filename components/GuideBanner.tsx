'use client';

import React from 'react';
import { Info } from 'lucide-react';

export function GuideBanner({ text }: { text: string }) {
  return (
    <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 flex items-start gap-2.5 print:hidden">
      <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
      <span>
        <strong>What this page does:</strong> {text}
      </span>
    </div>
  );
}
