import { useState } from 'react';
import { ChevronDown, ChevronUp, Info, ShieldCheck, ScanEye, FileText, UserCheck } from 'lucide-react';

export function HowItWorks() {
  const [open, setOpen] = useState(false);

  const signals = [
    {
      icon: FileText,
      title: '1. Text Extraction & Validation',
      desc: 'We read the printed fields (name, DOB, ID number, etc.) and check them for logical consistency — like whether the expiry date makes sense or the ID number has a valid format.',
    },
    {
      icon: ScanEye,
      title: '2. Image Tamper Detection',
      desc: 'We analyze the image at a pixel level using Error Level Analysis to spot regions that may have been digitally edited or photoshopped after the original photo was taken.',
    },
    {
      icon: UserCheck,
      title: '3. Face Matching',
      desc: 'Optionally, you can take a selfie and we compare it to the photo on the ID to confirm the person presenting the document is the same person shown on it.',
    },
    {
      icon: ShieldCheck,
      title: '4. Combined Verdict',
      desc: 'All three signals are combined into a single trust score and a clear verdict — low, medium, or high risk — so a reviewer knows what to do next.',
    },
  ];

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-slate-700 bg-slate-800/40">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-5 py-4 text-sm font-medium text-slate-200 hover:bg-slate-800/60"
      >
        <span className="flex items-center gap-2">
          <Info className="h-4 w-4 text-teal-400" />
          How This Works
        </span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>
      {open && (
        <div className="grid gap-4 border-t border-slate-700 p-5 sm:grid-cols-2">
          {signals.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.title} className="flex gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/10">
                  <Icon className="h-5 w-5 text-teal-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-100">{s.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
