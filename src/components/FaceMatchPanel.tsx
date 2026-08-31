import { UserCheck, UserX, AlertTriangle, MinusCircle } from 'lucide-react';
import type { FaceMatchResult } from '@/types/faceMatch';

interface FaceMatchPanelProps {
  faceMatch: FaceMatchResult | null;
}

const VERDICT_STYLES: Record<
  FaceMatchResult['verdict'],
  { label: string; className: string; Icon: typeof UserCheck }
> = {
  match: {
    label: 'Likely Same Person',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    Icon: UserCheck,
  },
  mismatch: {
    label: 'Faces Do Not Match',
    className: 'bg-red-500/15 text-red-300 border-red-500/40',
    Icon: UserX,
  },
  borderline: {
    label: 'Borderline — Review Needed',
    className: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
    Icon: AlertTriangle,
  },
  skipped: {
    label: 'Face Verification Skipped',
    className: 'bg-slate-600/30 text-slate-400 border-slate-600/40',
    Icon: MinusCircle,
  },
  error: {
    label: 'Face Match Error',
    className: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
    Icon: AlertTriangle,
  },
};

export function FaceMatchPanel({ faceMatch }: FaceMatchPanelProps) {
  if (!faceMatch) return null;

  const v = VERDICT_STYLES[faceMatch.verdict];
  const Icon = v.Icon;
  const showScore = faceMatch.verdict !== 'skipped' && faceMatch.verdict !== 'error';

  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-800/50">
      <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
        <span className="text-sm font-medium text-slate-200">Face Verification</span>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold ${v.className}`}>
          <Icon className="h-3.5 w-3.5" />
          {v.label}
        </span>
      </div>

      <div className="p-4">
        {showScore && (
          <div className="mb-4 text-center">
            <span className="text-3xl font-bold text-white">
              {faceMatch.matchScore}
              <span className="text-lg text-slate-400">% Similarity</span>
            </span>
          </div>
        )}

        {/* Side-by-side faces */}
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">ID Photo</p>
            <div className="mx-auto flex h-40 w-40 items-center justify-center overflow-hidden rounded-xl border border-slate-600 bg-slate-950">
              {faceMatch.idFaceDataUrl ? (
                <img
                  src={faceMatch.idFaceDataUrl}
                  alt="Face extracted from ID document"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xs text-slate-500">No face detected</span>
              )}
            </div>
          </div>
          <div className="text-center">
            <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">Selfie</p>
            <div className="mx-auto flex h-40 w-40 items-center justify-center overflow-hidden rounded-xl border border-slate-600 bg-slate-950">
              {faceMatch.selfieDataUrl ? (
                <img
                  src={faceMatch.selfieDataUrl}
                  alt="Captured verification selfie"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xs text-slate-500">Not captured</span>
              )}
            </div>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-400">{faceMatch.message}</p>
      </div>
    </div>
  );
}
