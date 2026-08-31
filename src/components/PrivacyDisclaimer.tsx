import { ShieldCheck } from 'lucide-react';

export function PrivacyDisclaimer() {
  return (
    <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-xl border border-slate-700/60 bg-slate-800/30 px-4 py-3 text-xs leading-relaxed text-slate-400">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
      <p>
        This is an educational prototype built for Smart India Hackathon. All
        processing happens locally in your browser — no documents or images are
        uploaded to any server or stored anywhere. This tool is not a certified
        KYC/identity verification service.
      </p>
    </div>
  );
}
