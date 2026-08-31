import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RotateCcw, Check, SkipForward, CameraOff, AlertCircle } from 'lucide-react';

interface SelfieCaptureProps {
  onCapture: (dataUrl: string | null) => void;
  /** Called when the user explicitly skips face verification. */
  onSkip: () => void;
}

/**
 * Webcam-based selfie capture using getUserMedia. Shows a live preview with
 * an oval alignment guide, a capture button, retake, and skip options.
 */
export function SelfieCapture({ onCapture, onSkip }: SelfieCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [captured, setCaptured] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  // Start the webcam stream.
  const startCamera = useCallback(async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      }
    } catch {
      setCameraError(
        'Could not access the camera. You can skip face verification and continue.',
      );
    }
  }, []);

  // Stop the webcam stream.
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCapture = useCallback(() => {
    const video = videoRef.current;
    if (!video || !cameraReady) return;

    // Draw the current video frame to a canvas (square crop centered on face).
    const size = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - size) / 2;
    const sy = (video.videoHeight - size) / 2;
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 320;
    const ctx = canvas.getContext('2d')!;
    // Mirror to match the preview (selfie view is flipped).
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, size, size, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCaptured(dataUrl);
    stopCamera();
  }, [cameraReady, stopCamera]);

  const handleRetake = useCallback(() => {
    setCaptured(null);
    startCamera();
  }, [startCamera]);

  const handleConfirm = useCallback(() => {
    stopCamera();
    onCapture(captured);
  }, [captured, onCapture, stopCamera]);

  const handleSkip = useCallback(() => {
    stopCamera();
    onSkip();
  }, [onSkip, stopCamera]);

  return (
    <div className="rounded-2xl border border-slate-700 bg-slate-800/50 p-5">
      <div className="mb-4 flex items-center gap-2">
        <Camera className="h-5 w-5 text-teal-400" />
        <h3 className="text-sm font-semibold text-slate-200">
          Step 2: Take a Verification Selfie
        </h3>
        <span className="ml-1 rounded-full bg-slate-700/50 px-2 py-0.5 text-[10px] font-medium uppercase text-slate-400">
          Optional
        </span>
      </div>

      {cameraError && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-yellow-500/30 bg-yellow-500/10 px-3 py-2.5 text-sm text-yellow-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{cameraError}</span>
        </div>
      )}

      {/* Video / preview area */}
      <div className="relative mx-auto flex h-64 w-64 items-center justify-center overflow-hidden rounded-2xl border border-slate-600 bg-slate-950">
        {captured ? (
          <img src={captured} alt="Captured selfie" className="h-full w-full object-cover" />
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover"
              style={{ transform: 'scaleX(-1)' }}
            />
            {/* Oval alignment guide overlay */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-48 w-36 rounded-[50%] border-2 border-teal-400/60 shadow-[0_0_0_1000px_rgba(2,6,23,0.35)]" />
            </div>
          </>
        )}
      </div>

      {/* Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {!captured && !cameraError && (
          <button
            onClick={handleCapture}
            disabled={!cameraReady}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-900/40 transition hover:from-teal-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Camera className="h-4 w-4" />
            Capture
          </button>
        )}
        {captured && (
          <>
            <button
              onClick={handleRetake}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-700/50 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
              Retake
            </button>
            <button
              onClick={handleConfirm}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/90 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              <Check className="h-4 w-4" />
              Use Selfie
            </button>
          </>
        )}
        {(cameraError || !cameraReady) && !captured && (
          <button
            onClick={handleSkip}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-700/50"
          >
            <CameraOff className="h-4 w-4" />
            Skip Face Verification
          </button>
        )}
        {cameraReady && !captured && (
          <button
            onClick={handleSkip}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-700/50"
          >
            <SkipForward className="h-4 w-4" />
            Skip
          </button>
        )}
      </div>
    </div>
  );
}
