import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ScanSearch,
  AlertCircle,
  RotateCcw,
  Upload,
  Camera,
  FileImage,
} from 'lucide-react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { UploadZone } from '@/components/UploadZone';
import { ProgressOverlay } from '@/components/ProgressOverlay';
import { VerificationReport } from '@/components/VerificationReport';
import { SelfieCapture } from '@/components/SelfieCapture';
import { Stepper, type StepState } from '@/components/Stepper';
import { HowItWorks } from '@/components/HowItWorks';
import { PrivacyDisclaimer } from '@/components/PrivacyDisclaimer';
import { useOCR } from '@/hooks/useOCR';
import { extractAllFields } from '@/utils/fieldExtraction';
import { runValidation } from '@/utils/validationEngine';
import { assessRisk } from '@/utils/riskScore';
import { generateELA } from '@/utils/errorLevelAnalysis';
import { compareFaces } from '@/utils/faceMatch';
import type { ExtractedFields } from '@/types';
import type { RiskAssessment } from '@/types/validation';
import type { ELAResult } from '@/types/ela';
import type { FaceMatchResult } from '@/types/faceMatch';

type Phase = 'idle' | 'ocr' | 'validation' | 'ela' | 'face' | 'done';
type WorkflowStep = 'upload' | 'selfie' | 'processing' | 'results';

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null);
  const [fields, setFields] = useState<ExtractedFields | null>(null);
  const [assessment, setAssessment] = useState<RiskAssessment | null>(null);
  const [ela, setEla] = useState<ELAResult | null>(null);
  const [faceMatch, setFaceMatch] = useState<FaceMatchResult | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [workflow, setWorkflow] = useState<WorkflowStep>('upload');
  const [faceError, setFaceError] = useState<string | null>(null);
  const [isSample, setIsSample] = useState(false);
  const sampleFetched = useRef(false);

  const { status, progress, error, result, recognize, reset } = useOCR();

  // --- File handling ---

  const handleFileSelected = useCallback(
    (f: File) => {
      setFile(f);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(f));
      setSelfieDataUrl(null);
      setFields(null);
      setAssessment(null);
      setEla(null);
      setFaceMatch(null);
      setFaceError(null);
      setIsSample(false);
      setWorkflow('selfie');
    },
    [previewUrl],
  );

  const handleSampleDocument = useCallback(async () => {
    if (sampleFetched.current) return;
    sampleFetched.current = true;
    try {
      const resp = await fetch('/sample-id.svg');
      const blob = await resp.blob();
      // Convert SVG to PNG via canvas so Tesseract and ELA can process it.
      const img = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const f = new File([pngBlob], 'sample-id.png', { type: 'image/png' });
        sampleFetched.current = false;
        handleFileSelected(f);
        setIsSample(true);
      }, 'image/png');
    } catch {
      sampleFetched.current = false;
    }
  }, [handleFileSelected]);

  const fullReset = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setSelfieDataUrl(null);
    setFields(null);
    setAssessment(null);
    setEla(null);
    setFaceMatch(null);
    setFaceError(null);
    setPhase('idle');
    setWorkflow('upload');
    setIsSample(false);
    reset();
  }, [previewUrl, reset]);

  // --- Selfie handling ---

  const handleSelfieCapture = useCallback((dataUrl: string | null) => {
    setSelfieDataUrl(dataUrl);
    setWorkflow('processing');
  }, []);

  const handleSelfieSkip = useCallback(() => {
    setSelfieDataUrl(null);
    setWorkflow('processing');
  }, []);

  // --- Main analysis pipeline ---

  const handleAnalyze = useCallback(async () => {
    if (!previewUrl) return;
    setFaceError(null);

    // Step 1: OCR.
    setPhase('ocr');
    const ocr = await recognize(previewUrl);
    if (!ocr) {
      setPhase('idle');
      setWorkflow('selfie');
      return;
    }

    // Step 2: field validation.
    setPhase('validation');
    const extracted = extractAllFields(ocr.text);
    setFields(extracted);

    // Step 3: image forensics (ELA).
    setPhase('ela');
    let elaResult: ELAResult | null = null;
    if (file) {
      try {
        elaResult = await generateELA(file);
        setEla(elaResult);
      } catch {
        setEla(null);
      }
    }

    // Step 4: face match.
    setPhase('face');
    let faceResult: FaceMatchResult | null = null;
    try {
      faceResult = await compareFaces(previewUrl, selfieDataUrl);
      setFaceMatch(faceResult);
    } catch {
      setFaceMatch(null);
      setFaceError('Face comparison failed unexpectedly.');
    }

    // Combine all signals into the final risk assessment.
    const faceScore = faceResult && faceResult.verdict !== 'skipped' && faceResult.verdict !== 'error'
      ? faceResult.matchScore
      : undefined;
    setAssessment(assessRisk(runValidation(extracted), elaResult?.suspicionScore, faceScore));
    setPhase('done');
    setWorkflow('results');
  }, [previewUrl, file, selfieDataUrl, recognize]);

  // --- Derived state ---

  const isProcessing =
    phase === 'ocr' || phase === 'validation' || phase === 'ela' || phase === 'face';
  const ocrActive = status === 'loading' || status === 'recognizing';
  const showResults = workflow === 'results' && !!result && !!fields && !!assessment;

  const phaseNote = useMemo(
    () => 'Phase 4 — Complete: OCR + validation + image forensics + face match',
    [],
  );

  const steps: { label: string; state: StepState }[] = useMemo(() => {
    const order: Phase[] = ['ocr', 'validation', 'ela', 'face'];
    const labels = ['Extracting Text', 'Validating Fields', 'Image Forensics', 'Face Match'];
    return labels.map((label, i) => {
      const p = order[i];
      if (phase === 'done') return { label, state: 'done' as StepState };
      if (phase === p) return { label, state: 'active' as StepState };
      const currentIdx = order.indexOf(phase);
      return { label, state: currentIdx > i ? ('done' as StepState) : ('pending' as StepState) };
    });
  }, [phase]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <Header />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {/* Intro */}
        <section className="mb-8 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            AI-Powered Identity Document Verification
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
            Upload an ID, optionally take a selfie, and get a complete
            verification report — text validation, image forensics, and face
            matching. Everything runs in your browser.
          </p>
        </section>

        {/* How it works + privacy (shown on the upload step) */}
        {workflow === 'upload' && (
          <div className="mb-8 flex flex-col gap-4">
            <HowItWorks />
            <PrivacyDisclaimer />
          </div>
        )}

        {/* Upload step */}
        {workflow === 'upload' && (
          <section className="mx-auto max-w-3xl">
            <UploadZone
              onFileSelected={handleFileSelected}
              previewUrl={null}
              onReset={fullReset}
            />
            <div className="mt-5 flex flex-col items-center gap-3">
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <div className="h-px w-12 bg-slate-700" />
                <span>or</span>
                <div className="h-px w-12 bg-slate-700" />
              </div>
              <button
                onClick={handleSampleDocument}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800/50 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
              >
                <FileImage className="h-4 w-4 text-teal-400" />
                Try with Sample Document
              </button>
              <p className="text-xs text-slate-500">
                Loads a synthetic demo ID — no real ID required.
              </p>
            </div>
          </section>
        )}

        {/* Selfie step */}
        {workflow === 'selfie' && previewUrl && (
          <section className="mx-auto flex max-w-3xl flex-col gap-6">
            {/* Document preview + confirm */}
            <div className="rounded-2xl border border-slate-700 bg-slate-800/50 p-5">
              <div className="mb-3 flex items-center gap-2">
                <Upload className="h-5 w-5 text-teal-400" />
                <h3 className="text-sm font-semibold text-slate-200">
                  Step 1: Document Uploaded
                </h3>
                {isSample && (
                  <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-medium uppercase text-teal-300">
                    Sample
                  </span>
                )}
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-600">
                <img
                  src={previewUrl}
                  alt="Uploaded document preview"
                  className="mx-auto max-h-[300px] w-full object-contain"
                />
              </div>
              <button
                onClick={fullReset}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Choose a different document
              </button>
            </div>

            {/* Selfie capture */}
            <SelfieCapture onCapture={handleSelfieCapture} onSkip={handleSelfieSkip} />
          </section>
        )}

        {/* Processing step */}
        {workflow === 'processing' && (
          <section className="mx-auto max-w-3xl">
            {ocrActive ? (
              <ProgressOverlay
                status={status as 'loading' | 'recognizing'}
                progress={progress}
              />
            ) : (
              <div className="rounded-2xl border border-slate-700 bg-slate-800/50 px-6 py-12 text-center">
                <Stepper steps={steps} />
                <p className="mt-5 text-sm text-slate-300">
                  {phase === 'validation' && 'Running field validation rules…'}
                  {phase === 'ela' && 'Running image forensics analysis…'}
                  {phase === 'face' && 'Comparing faces…'}
                </p>
              </div>
            )}
            {error && phase === 'ocr' && (
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-medium">OCR failed</p>
                  <p className="mt-0.5 text-red-200/80">{error}</p>
                  <button
                    onClick={() => setWorkflow('selfie')}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-red-200 underline-offset-2 hover:underline"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Back
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Results */}
        {showResults && result && fields && assessment && (
          <section className="mt-2">
            {faceError && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-4 py-2.5 text-sm text-yellow-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {faceError}
              </div>
            )}
            <VerificationReport
              imageUrl={previewUrl!}
              fields={fields}
              ocr={result}
              assessment={assessment}
              ela={ela}
              faceMatch={faceMatch}
            />
            <div className="mt-6 flex justify-center">
              <button
                onClick={fullReset}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-900/40 transition hover:from-teal-400 hover:to-blue-500"
              >
                <RotateCcw className="h-4 w-4" />
                Start New Verification
              </button>
            </div>
          </section>
        )}
      </main>

      <Footer phase={phaseNote} />
    </div>
  );
}

export default App;
