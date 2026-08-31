// Phase 4 — Face detection, descriptor extraction, and comparison using
// face-api.js (the @vladmandic/face-api maintained fork, which uses TF.js WASM).
// All processing is client-side; nothing is uploaded.

import * as faceapi from '@vladmandic/face-api';
import type { FaceMatchResult } from '@/types/faceMatch';

// Models are served from /public/models and loaded relative to the site root.
const MODEL_URL = '/models';

// face-api.js convention: a Euclidean distance below ~0.6 typically indicates
// the same person. We treat 0.6 as the match/no-match boundary.
const MATCH_THRESHOLD = 0.6;
// A "borderline" band around the threshold where we're not confident either way.
const BORDERLINE_BAND = 0.1;

let modelsLoaded = false;

/** Load the lightweight face detection, landmark, and recognition models. */
export async function loadFaceModels(): Promise<void> {
  if (modelsLoaded) return;
  await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
  await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
  await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
  modelsLoaded = true;
}

/** Load an image element from a data URL or object URL. */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for face detection.'));
    img.src = src;
  });
}

const DETECTOR_OPTIONS = new faceapi.TinyFaceDetectorOptions({
  inputSize: 416,
  scoreThreshold: 0.4,
});

/**
 * Detect a single face in an image and return its descriptor + a cropped
 * data URL of the face region. Returns null if no face is found.
 */
async function detectFace(
  img: HTMLImageElement,
): Promise<{ descriptor: Float32Array; faceDataUrl: string } | null> {
  const result = await faceapi
    .detectSingleFace(img, DETECTOR_OPTIONS)
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!result) return null;

  // Crop the face region to a data URL for display.
  const box = result.detection.box;
  // Pad the crop a bit so it looks natural.
  const pad = Math.max(box.width, box.height) * 0.15;
  const x = Math.max(0, box.x - pad);
  const y = Math.max(0, box.y - pad);
  const w = Math.min(img.naturalWidth - x, box.width + pad * 2);
  const h = Math.min(img.naturalHeight - y, box.height + pad * 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w);
  canvas.height = Math.round(h);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, x, y, w, h, 0, 0, w, h);

  return {
    descriptor: result.descriptor,
    faceDataUrl: canvas.toDataURL('image/jpeg', 0.9),
  };
}

/** Euclidean distance between two equal-length descriptor vectors. */
function euclideanDistance(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Map a raw distance to a 0-100 similarity percentage.
 * distance 0 -> 100%, distance >= MATCH_THRESHOLD*2 -> ~0%.
 */
function distanceToScore(distance: number): number {
  const maxDist = MATCH_THRESHOLD * 2;
  const ratio = Math.max(0, Math.min(1, 1 - distance / maxDist));
  return Math.round(ratio * 100);
}

/**
 * Run the full face-match pipeline: detect + extract descriptors from both
 * the ID photo and the selfie, then compare them.
 *
 * If the ID has no face, returns a "skipped" result so the rest of the
 * pipeline can continue without blocking.
 */
export async function compareFaces(
  idImageUrl: string,
  selfieDataUrl: string | null,
): Promise<FaceMatchResult> {
  // No selfie provided — skip face verification.
  if (!selfieDataUrl) {
    return {
      matchScore: 0,
      isMatch: false,
      distance: 1,
      verdict: 'skipped',
      message: 'Face verification was skipped — no selfie captured.',
      idFaceDataUrl: null,
      selfieDataUrl: null,
    };
  }

  try {
    await loadFaceModels();
  } catch {
    return {
      matchScore: 0,
      isMatch: false,
      distance: 1,
      verdict: 'error',
      message: 'Could not load face recognition models. Check your connection and try again.',
      idFaceDataUrl: null,
      selfieDataUrl,
    };
  }

  let idImg: HTMLImageElement;
  let selfieImg: HTMLImageElement;
  try {
    idImg = await loadImage(idImageUrl);
    selfieImg = await loadImage(selfieDataUrl);
  } catch {
    return {
      matchScore: 0,
      isMatch: false,
      distance: 1,
      verdict: 'error',
      message: 'Could not load images for face comparison.',
      idFaceDataUrl: null,
      selfieDataUrl,
    };
  }

  let idFace: { descriptor: Float32Array; faceDataUrl: string } | null;
  let selfieFace: { descriptor: Float32Array; faceDataUrl: string } | null;
  try {
    idFace = await detectFace(idImg);
    selfieFace = await detectFace(selfieImg);
  } catch {
    return {
      matchScore: 0,
      isMatch: false,
      distance: 1,
      verdict: 'error',
      message: 'Face detection failed unexpectedly.',
      idFaceDataUrl: null,
      selfieDataUrl,
    };
  }

  if (!idFace) {
    return {
      matchScore: 0,
      isMatch: false,
      distance: 1,
      verdict: 'skipped',
      message: 'No face detected on the document — face match was skipped.',
      idFaceDataUrl: null,
      selfieDataUrl,
    };
  }
  if (!selfieFace) {
    return {
      matchScore: 0,
      isMatch: false,
      distance: 1,
      verdict: 'error',
      message: 'No face detected in the selfie. Try retaking in better lighting.',
      idFaceDataUrl: idFace.faceDataUrl,
      selfieDataUrl,
    };
  }

  const distance = euclideanDistance(idFace.descriptor, selfieFace.descriptor);
  const matchScore = distanceToScore(distance);

  let verdict: FaceMatchResult['verdict'];
  let message: string;

  if (distance <= MATCH_THRESHOLD - BORDERLINE_BAND) {
    verdict = 'match';
    message = `Face Match: ${matchScore}% similarity — likely the same person.`;
  } else if (distance >= MATCH_THRESHOLD + BORDERLINE_BAND) {
    verdict = 'mismatch';
    message = `Face Match: ${matchScore}% similarity — faces do not appear to match.`;
  } else {
    verdict = 'borderline';
    message = `Face Match: ${matchScore}% similarity — result is borderline, manual review recommended.`;
  }

  return {
    matchScore,
    isMatch: verdict === 'match',
    distance,
    verdict,
    message,
    idFaceDataUrl: idFace.faceDataUrl,
    selfieDataUrl: selfieFace.faceDataUrl,
  };
}
