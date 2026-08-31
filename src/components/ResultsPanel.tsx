import { useState } from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';
import type { ExtractedFields, OCRResult } from '@/types';
import type { RiskAssessment } from '@/types/validation';
import type { ELAResult } from '@/types/ela';
import { ConfidenceBadge } from './ConfidenceBadge';
import { RiskAssessmentCard } from './RiskAssessmentCard';
import { RuleBreakdown } from './RuleBreakdown';
import { ELAVisualizationPanel } from './ELAVisualizationPanel';

interface ResultsPanelProps {
  imageUrl: string;
  fields: ExtractedFields;
  ocr: OCRResult;
  assessment: RiskAssessment;
  ela: ELAResult | null;
}

export function ResultsPanel({ imageUrl, fields, ocr, assessment, ela }: ResultsPanelProps) {
  const [showRaw, setShowRaw] = useState(false);
  const fieldList: Array<keyof ExtractedFields> = [
    'name',
    'dob',
    'idNumber',
    'gender',
    'expiryDate',
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Risk assessment sits on top, full width */}
      <RiskAssessmentCard assessment={assessment} />

      <div className="grid gap-6 lg:grid-cols-2">
      {/* Left: document image */}
      <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-800/50">
        <div className="border-b border-slate-700 px-4 py-3 text-sm font-medium text-slate-300">
          Uploaded Document
        </div>
        <img
          src={imageUrl}
          alt="Analyzed document"
          className="mx-auto max-h-[480px] w-full object-contain"
        />
      </div>

      {/* Right: extracted fields */}
      <div className="flex flex-col gap-4">
        <div className="rounded-2xl border border-slate-700 bg-slate-800/50">
          <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
            <span className="text-sm font-medium text-slate-300">Extracted Fields</span>
            <span className="text-xs text-slate-400">
              Overall OCR confidence:{' '}
              <span className="font-semibold text-teal-400">{ocr.confidence}%</span>
            </span>
          </div>
          <dl className="divide-y divide-slate-700/60">
            {fieldList.map((key) => {
              const f = fields[key];
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <dt className="text-xs uppercase tracking-wide text-slate-400">
                      {f.label}
                    </dt>
                    <dd className="mt-0.5 truncate text-sm font-medium text-slate-100">
                      {f.value ?? (
                        <span className="italic text-slate-500">Not detected</span>
                      )}
                    </dd>
                  </div>
                  <ConfidenceBadge level={f.confidenceLevel} />
                </div>
              );
            })}
          </dl>
        </div>

        {/* Collapsible raw OCR text */}
        <div className="rounded-2xl border border-slate-700 bg-slate-800/50">
          <button
            onClick={() => setShowRaw((s) => !s)}
            className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-slate-300 hover:bg-slate-800/70"
          >
            <span className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-400" />
              View Raw OCR Text
            </span>
            {showRaw ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {showRaw && (
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap border-t border-slate-700 px-4 py-3 text-xs leading-relaxed text-slate-300">
              {ocr.text || '(no text extracted)'}
            </pre>
          )}
        </div>
      </div>

      </div>

      {/* Full-width rule breakdown below the two columns */}
      <RuleBreakdown results={assessment.results} />

      {/* Image forensics (ELA) panel */}
      {ela && (
        <ELAVisualizationPanel originalImageUrl={imageUrl} ela={ela} />
      )}
    </div>
  );
}
