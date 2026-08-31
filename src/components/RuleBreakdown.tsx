import { CheckCircle2, XCircle, MinusCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { ValidationResult } from '@/types/validation';

interface RuleBreakdownProps {
  results: ValidationResult[];
}

const SEVERITY_COLOR: Record<string, string> = {
  high: 'text-red-400',
  medium: 'text-yellow-400',
  low: 'text-slate-400',
};

function StatusIcon({ status, severity }: { status: ValidationResult['status']; severity: string }) {
  if (status === 'passed') return <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />;
  if (status === 'skipped') return <MinusCircle className="h-5 w-5 shrink-0 text-slate-500" />;
  return <XCircle className={`h-5 w-5 shrink-0 ${SEVERITY_COLOR[severity] ?? 'text-red-400'}`} />;
}

export function RuleBreakdown({ results }: RuleBreakdownProps) {
  const [open, setOpen] = useState(true);

  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-800/50">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-slate-300 hover:bg-slate-800/70"
      >
        <span>Validation Rule Breakdown ({results.length} rules)</span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>

      {open && (
        <ul className="divide-y divide-slate-700/60 border-t border-slate-700">
          {results.map((r) => (
            <li key={r.ruleId} className="flex items-start gap-3 px-4 py-3">
              <StatusIcon status={r.status} severity={r.severity} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-slate-100">{r.ruleName}</span>
                  {r.status === 'failed' && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase ${SEVERITY_COLOR[r.severity] ?? 'text-red-400'} bg-slate-700/50`}>
                      {r.severity}
                    </span>
                  )}
                  {r.status === 'skipped' && (
                    <span className="rounded-full bg-slate-700/50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-400">
                      skipped
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{r.message}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
