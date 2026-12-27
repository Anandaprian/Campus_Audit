import React from 'react';

interface TermTipProps {
  label: string;
  tip: string;
}

export function TermTip({ label, tip }: TermTipProps) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{label}</span>
      <span
        title={tip}
        aria-label={tip}
        className="inline-flex items-center justify-center w-4 h-4 rounded-[2px] bg-[#eef2f5] border border-[#b8c5d1] text-[var(--navy)] text-[11px] font-bold cursor-help select-none hover:bg-[#dce4ec]"
      >
        ?
      </span>
    </span>
  );
}
