import type { ConfidenceLevel } from '@/types';

interface ConfidenceBadgeProps {
  level: ConfidenceLevel;
}

const STYLES: Record<ConfidenceLevel, { label: string; className: string }> = {
  high: {
    label: 'High',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  medium: {
    label: 'Medium',
    className: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30',
  },
  low: {
    label: 'Low',
    className: 'bg-red-500/15 text-red-300 border-red-500/30',
  },
  none: {
    label: 'None',
    className: 'bg-slate-700/40 text-slate-400 border-slate-600/40',
  },
};

export function ConfidenceBadge({ level }: ConfidenceBadgeProps) {
  const s = STYLES[level];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${s.className}`}
    >
      {s.label}
    </span>
  );
}
