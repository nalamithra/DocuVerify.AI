import { useState } from 'react';
import { Info, ScanEye, ImageOff } from 'lucide-react';
import type { ELAResult } from '@/types/ela';

interface ELAVisualizationPanelProps {
  originalImageUrl: string;
  ela: ELAResult;
}

const RISK_LABEL: Record<'low' | 'medium' | 'high', { label: string; className: string }> = {
  low: { label: 'Low', className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  medium: { label: 'Medium', className: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40' },
  high: { label: 'High', className: 'bg-red-500/15 text-red-300 border-red-500/40' },
};

function riskBucket(score: number): 'low' | 'medium' | 'high' {
  if (score <= 30) return 'low';
  if (score <= 60) return 'medium';
  return 'high';
}

export function ELAVisualizationPanel({
  originalImageUrl,
  ela,
}: ELAVisualizationPanelProps) {
  const [view, setView] = useState<'ela' | 'original'>('ela');
  const [showInfo, setShowInfo] = useState(false);
  const bucket = riskBucket(ela.suspicionScore);
  const risk = RISK_LABEL[bucket];

  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-800/50">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 px-4 py-3">
        <div className="flex items-center gap-2">
          <ScanEye className="h-5 w-5 text-teal-400" />
          <span className="text-sm font-medium text-slate-200">
            Image Forensics Analysis
          </span>
          <button
            onClick={() => setShowInfo((s) => !s)}
            className="ml-1 text-slate-500 hover:text-slate-300"
            aria-label="What is ELA?"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
        <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900/60 p-0.5 text-xs">
          <button
            onClick={() => setView('ela')}
            className={`rounded-md px-3 py-1 font-medium transition ${
              view === 'ela' ? 'bg-teal-500/20 text-teal-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            ELA View
          </button>
          <button
            onClick={() => setView('original')}
            className={`rounded-md px-3 py-1 font-medium transition ${
              view === 'original' ? 'bg-teal-500/20 text-teal-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Original
          </button>
        </div>
      </div>

      {showInfo && (
        <div className="border-b border-slate-700 bg-slate-900/40 px-4 py-2.5 text-xs leading-relaxed text-slate-400">
          Error Level Analysis (ELA) re-compresses the image at a fixed JPEG quality
          and compares it to the original. Regions edited after the original
          compression appear brighter in the ELA map because they were compressed
          a different number of times. Bright, isolated patches can indicate
          digital editing — but compression noise and camera artifacts can too.
        </div>
      )}

      {/* Image with optional region overlay */}
      <div className="relative bg-slate-950/60">
        {view === 'ela' ? (
          <div className="relative mx-auto">
            <img
              src={ela.elaImageDataUrl}
              alt="ELA difference map"
              className="mx-auto max-h-[420px] w-full object-contain"
            />
            {/* Overlay bounding boxes for suspicious regions */}
            {ela.suspiciousRegions.map((region, i) => (
              <div
                key={i}
                className="pointer-events-none absolute border-2 border-red-500/80 bg-red-500/10"
                style={{
                  left: `${(region.x / ela.width) * 100}%`,
                  top: `${(region.y / ela.height) * 100}%`,
                  width: `${(region.width / ela.width) * 100}%`,
                  height: `${(region.height / ela.height) * 100}%`,
                }}
              />
            ))}
          </div>
        ) : (
          <img
            src={originalImageUrl}
            alt="Original document"
            className="mx-auto max-h-[420px] w-full object-contain"
          />
        )}
        {view === 'ela' && ela.suspiciousRegions.length === 0 && (
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-slate-950/70 py-1.5 text-xs text-slate-400">
            <ImageOff className="h-3.5 w-3.5" /> No suspicious regions detected
          </div>
        )}
      </div>

      {/* Summary card */}
      <div className="border-t border-slate-700 px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-300">Tamper Suspicion Score</span>
            <span className="text-2xl font-bold text-white">
              {ela.suspicionScore}
              <span className="text-sm text-slate-400">/100</span>
            </span>
          </div>
          <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${risk.className}`}>
            {risk.label} Risk
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          We detected {ela.suspiciousRegions.length} region
          {ela.suspiciousRegions.length === 1 ? '' : 's'} with unusual compression
          artifacts, which can indicate digital editing. This does not confirm
          tampering — natural JPEG compression variance, image quality, or camera
          artifacts can also cause this.
        </p>
      </div>
    </div>
  );
}
