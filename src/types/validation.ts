// Phase 2 — Rule-based validation engine types

import type { ExtractedFields } from './index';

/** How serious a rule failure is. Passed rules carry no severity weight. */
export type Severity = 'low' | 'medium' | 'high';

/** Status of a single rule evaluation. "skipped" means a required field was missing. */
export type RuleStatus = 'passed' | 'failed' | 'skipped';

/** Result returned by one validation rule function. */
export interface ValidationResult {
  ruleId: string;
  ruleName: string;
  status: RuleStatus;
  severity: Severity;
  message: string;
}

/** A validation rule: takes the extracted fields and returns a result. */
export type ValidationRule = (fields: ExtractedFields) => ValidationResult;

/** Risk category bucket the final score maps to. */
export type RiskCategory = 'low' | 'medium' | 'high';

/** Overall risk assessment combining text + image forensics + face match. */
export interface RiskAssessment {
  /** Combined final score 0-100 (100 = fully trustworthy). */
  score: number;
  category: RiskCategory;
  categoryLabel: string;
  summary: string; // e.g. "This document passed 5 of 7 validation checks."
  results: ValidationResult[];
  passedCount: number;
  failedCount: number;
  skippedCount: number;
  /** Text/field-consistency sub-score (0-100, higher = better). */
  textScore: number;
  /** Image-integrity sub-score (0-100, higher = better). Null when ELA not run. */
  imageScore: number | null;
  /** Face-match sub-score (0-100, higher = better). Null when face match skipped/failed. */
  faceScore: number | null;
}
