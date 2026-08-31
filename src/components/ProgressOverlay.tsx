import { Loader2, ScanLine } from 'lucide-react';

interface ProgressOverlayProps {
  status: 'loading' | 'recognizing';
  progress: number;
}

export function ProgressOverlay({ status, progress }: ProgressOverlayProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-slate-700 bg-slate-800/50 px-6 py-16 text-center">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <Loader2 className="h-16 w-16 animate-spin text-teal-400" strokeWidth={1.5} />
        <ScanLine className="absolute h-7 w-7 text-teal-300" />
      </div>
      <div>
        <p className="text-base font-medium text-slate-100">
          {status === 'loading' ? 'Loading OCR engine…' : 'Extracting text…'}
        </p>
        <p className="mt-1 text-sm text-slate-400">{progress}%</p>
      </div>
      <div className="h-1.5 w-56 overflow-hidden rounded-full bg-slate-700">
        <div
          className="h-full bg-gradient-to-r from-teal-400 to-blue-500 transition-all duration-200"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
