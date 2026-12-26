import React from 'react';

interface TermTipProps {
  label: string;
  tip: string;
}

export function TermTip({ label, tip }: TermTipProps) {
  return (
    <span className="inline-flex items-center gap-1">
      <span>{label}</span>
      <span
        title={tip}
        aria-label={tip}
        className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-slate-200/90 text-slate-600 text-[9px] font-bold cursor-help select-none hover:bg-slate-300"
      >
        ?
      </span>
    </span>
  );
}
