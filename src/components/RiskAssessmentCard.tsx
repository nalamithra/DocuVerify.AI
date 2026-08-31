import { ShieldCheck, ShieldAlert, ShieldX } from 'lucide-react';
import type { RiskAssessment } from '@/types/validation';

interface RiskAssessmentCardProps {
  assessment: RiskAssessment;
}

const STYLES = {
  low: {
    icon: ShieldCheck,
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    bar: 'from-emerald-400 to-teal-500',
    glow: 'shadow-emerald-900/20',
    iconColor: 'text-emerald-400',
  },
  medium: {
    icon: ShieldAlert,
    badge: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
    bar: 'from-yellow-400 to-amber-500',
    glow: 'shadow-yellow-900/20',
    iconColor: 'text-yellow-400',
  },
  high: {
    icon: ShieldX,
    badge: 'bg-red-500/15 text-red-300 border-red-500/40',
    bar: 'from-red-400 to-rose-600',
    glow: 'shadow-red-900/20',
    iconColor: 'text-red-400',
  },
} as const;

export function RiskAssessmentCard({ assessment }: RiskAssessmentCardProps) {
  const s = STYLES[assessment.category];
  const Icon = s.icon;

  return (
    <div className={`rounded-2xl border border-slate-700 bg-slate-800/50 p-5 shadow-lg ${s.glow}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${s.badge}`}>
            <Icon className={`h-7 w-7 ${s.iconColor}`} />
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Risk Assessment</p>
            <p className="text-lg font-bold text-white">{assessment.categoryLabel}</p>
            <p className="mt-0.5 text-sm text-slate-300">{assessment.summary}</p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center sm:items-end">
          <span className="text-3xl font-bold text-white">
            {assessment.score}
            <span className="text-lg text-slate-400">/100</span>
          </span>
          <span className="mt-1 text-xs text-slate-400">
            {assessment.passedCount} passed · {assessment.failedCount} failed · {assessment.skippedCount} skipped
          </span>
        </div>
      </div>

      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-700">
        <div
          className={`h-full bg-gradient-to-r ${s.bar} transition-all duration-500`}
          style={{ width: `${assessment.score}%` }}
        />
      </div>

      {/* Sub-scores from text validation + image forensics */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-700/60 bg-slate-900/40 px-3 py-2.5">
          <p className="text-xs text-slate-400">Text / Field Consistency</p>
          <p className="mt-0.5 text-lg font-semibold text-white">
            {assessment.textScore}
            <span className="text-sm text-slate-500">/100</span>
          </p>
        </div>
        <div className="rounded-lg border border-slate-700/60 bg-slate-900/40 px-3 py-2.5">
          <p className="text-xs text-slate-400">Image Integrity</p>
          {assessment.imageScore !== null ? (
            <p className="mt-0.5 text-lg font-semibold text-white">
              {assessment.imageScore}
              <span className="text-sm text-slate-500">/100</span>
            </p>
          ) : (
            <p className="mt-0.5 text-sm italic text-slate-500">Not analyzed</p>
          )}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-500">
        Note: OCR misreads can cause false positives. This tool is designed to assist
        human review, not replace it entirely.
      </p>
    </div>
  );
}
