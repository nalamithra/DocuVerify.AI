// Phase 4 — Face match types

/** Result of comparing an ID photo face against a selfie. */
export interface FaceMatchResult {
  /** 0-100 similarity percentage (100 = identical descriptor). */
  matchScore: number;
  /** Whether the two faces are considered the same person. */
  isMatch: boolean;
  /** Raw Euclidean distance between the two descriptors. */
  distance: number;
  /** Human-readable verdict label. */
  verdict: 'match' | 'mismatch' | 'borderline' | 'skipped' | 'error';
  /** Explanation string for the UI. */
  message: string;
  /** Data URL of the cropped ID photo face, if detection succeeded. */
  idFaceDataUrl: string | null;
  /** Data URL of the captured selfie, if provided. */
  selfieDataUrl: string | null;
}

/** Status of the face-match pipeline surfaced to the UI. */
export type FaceMatchStatus = 'idle' | 'loading' | 'done' | 'error';
