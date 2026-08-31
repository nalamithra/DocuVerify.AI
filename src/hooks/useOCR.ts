import { useCallback, useRef, useState } from 'react';
import Tesseract from 'tesseract.js';
import type { OCRResult, OCRStatus } from '@/types';

interface UseOCRReturn {
  status: OCRStatus;
  progress: number; // 0-100
  error: string | null;
  result: OCRResult | null;
  /** Run OCR on an image URL (object URL or data URL). */
  recognize: (imageUrl: string) => Promise<OCRResult | null>;
  reset: () => void;
}

/**
 * Wraps Tesseract.js so UI components stay free of OCR plumbing.
 * Surfaces status, progress percentage, errors, and the final result.
 */
export function useOCR(): UseOCRReturn {
  const [status, setStatus] = useState<OCRStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OCRResult | null>(null);
  const workerRef = useRef<Tesseract.Worker | null>(null);

  const recognize = useCallback(async (imageUrl: string): Promise<OCRResult | null> => {
    setStatus('loading');
    setProgress(0);
    setError(null);
    setResult(null);
    try {
      const worker = await Tesseract.createWorker('eng', 1, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') {
            setStatus('recognizing');
            setProgress(Math.round(m.progress * 100));
          } else if (m.status === 'loading' || m.status === 'initializing') {
            setStatus('loading');
            setProgress(Math.round((m.progress ?? 0) * 100));
          }
        },
      });
      workerRef.current = worker;

      const { data } = await worker.recognize(imageUrl);
      const text = (data?.text ?? '').trim();
      const confidence = Math.round(data?.confidence ?? 0);

      await worker.terminate();
      workerRef.current = null;

      if (!text) {
        setStatus('error');
        setError(
          "We couldn't read this document clearly. Try a clearer, well-lit photo.",
        );
        return null;
      }

      setResult({ text, confidence });
      setStatus('done');
      return { text, confidence };
    } catch (e) {
      setStatus('error');
      setError(
        "We couldn't read this document clearly. Try a clearer, well-lit photo.",
      );
      return null;
    }
  }, []);

  const reset = useCallback(() => {
    setStatus('idle');
    setProgress(0);
    setError(null);
    setResult(null);
  }, []);

  return { status, progress, error, result, recognize, reset };
}
