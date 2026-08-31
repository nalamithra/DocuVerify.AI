// Phase 4 — Master risk score combining all three fraud signals:
//   1. Text / field validation (Phase 2)
//   2. Image integrity / ELA tamper detection (Phase 3)
//   3. Face match (Phase 4)
//
// Weight rationale: text consistency and image integrity are the primary
// document-authenticity signals, so they carry the most weight. Face match is
// a strong identity signal but is skipped in many demo scenarios (no webcam),
// so when present it gets a meaningful but not dominant share. When a signal is
// unavailable (skipped/failed), its weight is redistributed proportionally
// across the remaining signals so the score stays meaningful.
//
// Default weights (sum to 1.0 when all three are present):
//   text 0.35  +  image 0.35  +  face 0.30

import type { ValidationResult, RiskAssessment, RiskCategory } from '@/types/validation';

const PENALTY: Record<string, number> = { high: 30, medium: 15, low: 5 };

export const TEXT_WEIGHT = 0.35;
export const IMAGE_WEIGHT = 0.35;
export const FACE_WEIGHT = 0.3;

/** Category labels for the final verdict banner. */
export const VERDICT_LABELS: Record<RiskCategory, string> = {
  low: 'VERIFIED — Low Risk',
  medium: 'REVIEW RECOMMENDED — Medium Risk',
  high: 'HIGH RISK — Manual Review Required',
};

/**
 * Convert a list of rule results into a 0-100 trust score.
 * Starts at 100; each failed rule subtracts based on severity.
 */
export function calculateScore(results: ValidationResult[]): number {
  let score = 100;
  for (const r of results) {
    if (r.status === 'failed') {
      score -= PENALTY[r.severity] ?? 0;
    }
  }
  return Math.max(0, Math.min(100, score));
}

export function scoreToCategory(score: number): { category: RiskCategory; label: string } {
  if (score >= 80) return { category: 'low', label: 'Low Risk — Document Appears Consistent' };
  if (score >= 50) return { category: 'medium', label: 'Medium Risk — Some Inconsistencies Found' };
  return { category: 'high', label: 'High Risk — Multiple Red Flags Detected' };
}

export function suspicionToImageScore(suspicionScore: number): number {
  return Math.max(0, Math.min(100, 100 - suspicionScore));
}

/**
 * Build the full RiskAssessment from text rule results, optional image
 * suspicion score, and optional face match score (0-100 similarity).
 */
export function assessRisk(
  results: ValidationResult[],
  imageSuspicionScore?: number,
  faceMatchScore?: number,
): RiskAssessment {
  const textScore = calculateScore(results);
  const imageScore =
    imageSuspicionScore !== undefined ? suspicionToImageScore(imageSuspicionScore) : null;
  const faceScore = faceMatchScore !== undefined && faceMatchScore > 0 ? faceMatchScore : null;

  // Weighted average, redistributing weight from unavailable signals.
  let score: number;
  if (faceScore !== null && imageScore !== null) {
    score = textScore * TEXT_WEIGHT + imageScore * IMAGE_WEIGHT + faceScore * FACE_WEIGHT;
  } else if (imageScore !== null) {
    // No face — split its weight between text and image.
    const w = TEXT_WEIGHT / (TEXT_WEIGHT + IMAGE_WEIGHT);
    score = textScore * w + imageScore * (1 - w);
  } else if (faceScore !== null) {
    // No image — split between text and face.
    const w = TEXT_WEIGHT / (TEXT_WEIGHT + FACE_WEIGHT);
    score = textScore * w + faceScore * (1 - w);
  } else {
    score = textScore;
  }
  score = Math.round(Math.max(0, Math.min(100, score)));

  const { category, label } = scoreToCategory(score);
  const passedCount = results.filter((r) => r.status === 'passed').length;
  const failedCount = results.filter((r) => r.status === 'failed').length;
  const skippedCount = results.filter((r) => r.status === 'skipped').length;
  const totalRun = passedCount + failedCount;
  const summary = `This document passed ${passedCount} of ${totalRun} validation check${totalRun === 1 ? '' : 's'}.`;

  return {
    score,
    category,
    categoryLabel: label,
    summary,
    results,
    passedCount,
    failedCount,
    skippedCount,
    textScore,
    imageScore,
    faceScore,
  };
}
