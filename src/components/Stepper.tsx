import { Check, Loader2, Circle } from 'lucide-react';

export type StepState = 'pending' | 'active' | 'done';

interface StepperProps {
  steps: { label: string; state: StepState }[];
}

export function Stepper({ steps }: StepperProps) {
  return (
    <div className="mx-auto flex max-w-2xl items-center justify-center gap-1 sm:gap-2">
      {steps.map((step, i) => (
        <div key={i} className="flex items-center gap-1 sm:gap-2">
          <div className="flex items-center gap-2">
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                step.state === 'done'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                  : step.state === 'active'
                    ? 'border-teal-400 bg-teal-400/15 text-teal-300'
                    : 'border-slate-600 bg-slate-800/50 text-slate-500'
              }`}
            >
              {step.state === 'done' ? (
                <Check className="h-4 w-4" />
              ) : step.state === 'active' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Circle className="h-3.5 w-3.5" />
              )}
            </div>
            <span
              className={`hidden text-xs font-medium sm:inline ${
                step.state === 'pending' ? 'text-slate-500' : 'text-slate-200'
              }`}
            >
              {step.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={`h-px w-4 sm:w-8 ${
                step.state === 'done' ? 'bg-emerald-500/50' : 'bg-slate-700'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
