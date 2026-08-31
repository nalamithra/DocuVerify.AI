// Phase 2 — Rule-based validation engine.
// Each rule is a pure function that takes ExtractedFields and returns a ValidationResult.
// Rules are intentionally decoupled from React/UI so they could run in a backend later.

import type { ExtractedFields } from '@/types';
import type { Severity, ValidationResult, ValidationRule } from '@/types/validation';
import { verhoeffValidate } from './verhoeff';

/** A rule was skipped because a required field wasn't detected. */
function skipped(ruleId: string, ruleName: string, reason: string): ValidationResult {
  return { ruleId, ruleName, status: 'skipped', severity: 'low', message: reason };
}
function passed(ruleId: string, ruleName: string, message: string, severity: Severity = 'low'): ValidationResult {
  return { ruleId, ruleName, status: 'passed', severity, message };
}
function failed(ruleId: string, ruleName: string, severity: Severity, message: string): ValidationResult {
  return { ruleId, ruleName, status: 'failed', severity, message };
}

// --- Date helpers -----------------------------------------------------------

// Accepts "DD/MM/YYYY" (Phase 1's normalized format) and returns a Date or null.
function parseDate(s: string): Date | null {
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  // Guard against rollover (e.g. 31/02/2001 -> 03/03/2001).
  if (
    d.getDate() !== Number(dd) ||
    d.getMonth() !== Number(mm) - 1 ||
    d.getFullYear() !== Number(yyyy)
  ) {
    return null;
  }
  return d;
}

function today(): Date {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
}

function fmt(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

// --- Rules ------------------------------------------------------------------

/** Rule a) Date of Birth plausibility. */
const checkDOBPlausibility: ValidationRule = (fields) => {
  const raw = fields.dob.value;
  if (!raw) return skipped('dob_plausibility', 'Date of Birth Plausibility', 'Skipped — Date of Birth not detected.');

  const d = parseDate(raw);
  if (!d) {
    return failed('dob_plausibility', 'Date of Birth Plausibility', 'high', `The date of birth "${raw}" could not be parsed into a valid calendar date. This may indicate an OCR misread or a fabricated value.`);
  }
  const now = today();
  if (d > now) {
    return failed('dob_plausibility', 'Date of Birth Plausibility', 'high', `The date of birth (${raw}) is in the future, which is impossible and a strong sign of a tampered or fabricated document.`);
  }
  let ageMs = now.getTime() - d.getTime();
  const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
  if (ageYears > 120) {
    return failed('dob_plausibility', 'Date of Birth Plausibility', 'medium', `The date of birth (${raw}) implies an age of ${Math.floor(ageYears)} years, which is implausible (over 120). Likely an OCR error or fabricated field.`);
  }
  return passed('dob_plausibility', 'Date of Birth Plausibility', `Date of birth (${raw}) is a valid calendar date and the implied age is plausible.`);
};

/** Rule b) Expiry date logic. */
const checkExpiryLogic: ValidationRule = (fields) => {
  const expRaw = fields.expiryDate.value;
  const dobRaw = fields.dob.value;
  if (!expRaw) return skipped('expiry_logic', 'Expiry Date Logic', 'Skipped — Expiry Date not detected.');

  const exp = parseDate(expRaw);
  if (!exp) {
    return failed('expiry_logic', 'Expiry Date Logic', 'high', `The expiry date "${expRaw}" could not be parsed into a valid calendar date.`);
  }

  // Expiry before DOB — logically impossible.
  if (dobRaw) {
    const dob = parseDate(dobRaw);
    if (dob && exp < dob) {
      return failed('expiry_logic', 'Expiry Date Logic', 'high', `Expiry date (${fmt(exp)}) is before the date of birth (${fmt(dob)}) — this is logically impossible and suggests document tampering or an OCR misread.`);
    }
  }

  // Expired document — informational, not necessarily fraud.
  const now = today();
  if (exp < now) {
    return failed('expiry_logic', 'Expiry Date Logic', 'medium', `This document expired on ${fmt(exp)}. An expired document is not necessarily fraudulent, but it is no longer valid for identity verification.`);
  }
  return passed('expiry_logic', 'Expiry Date Logic', `Expiry date (${fmt(exp)}) is valid and in the future.`);
};

// ID format definitions — modular so more formats can be added.
interface IDFormat {
  name: string;
  test: (id: string) => boolean;
  validate: (id: string) => boolean;
}

const PAN_FORMAT: IDFormat = {
  // PAN: 5 letters + 4 digits + 1 letter, e.g. ABCDE1234F
  name: 'PAN-like (5 letters + 4 digits + 1 letter)',
  test: (id) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(id),
  validate: () => true, // PAN uses a non-public checksum; format match only.
};

const AADHAAR_FORMAT: IDFormat = {
  // Aadhaar: 12 digits, last digit is a Verhoeff check digit.
  name: 'Aadhaar-like (12 digits, Verhoeff checksum)',
  test: (id) => /^\d{12}$/.test(id),
  validate: (id) => verhoeffValidate(id),
};

const GENERIC_FORMAT: IDFormat = {
  // Generic: 8-16 alphanumeric chars with at least one letter and one digit.
  name: 'Generic alphanumeric ID (8-16 chars)',
  test: (id) => /^[A-Z0-9]{8,16}$/.test(id) && /[A-Z]/.test(id) && /[0-9]/.test(id),
  validate: () => true,
};

const ID_FORMATS: IDFormat[] = [PAN_FORMAT, AADHAAR_FORMAT, GENERIC_FORMAT];

/** Rule c) ID number format & checksum. */
const checkIDNumber: ValidationRule = (fields) => {
  const raw = fields.idNumber.value;
  if (!raw) return skipped('id_format', 'ID Number Format & Checksum', 'Skipped — ID Number not detected.');

  for (const fmt of ID_FORMATS) {
    if (fmt.test(raw)) {
      const ok = fmt.validate(raw);
      if (ok) {
        return passed('id_format', 'ID Number Format & Checksum', `ID number "${raw}" matches the ${fmt.name} format and passes its checksum/validation.`);
      }
      return failed('id_format', 'ID Number Format & Checksum', 'high', `ID number "${raw}" matches the ${fmt.name} format but FAILS its checksum validation. This is a strong red flag for a fabricated number.`);
    }
  }
  return failed('id_format', 'ID Number Format & Checksum', 'medium', `ID number "${raw}" does not match any known format (PAN, Aadhaar, or generic alphanumeric). It may be a different document type or an OCR misread.`);
};

/** Rule d) Name field sanity. */
const checkNameSanity: ValidationRule = (fields) => {
  const raw = fields.name.value;
  if (!raw) return skipped('name_sanity', 'Name Field Sanity', 'Skipped — Name not detected.');

  if (/\d/.test(raw)) {
    return failed('name_sanity', 'Name Field Sanity', 'high', `The extracted name "${raw}" contains digits. Real names do not contain numbers — this indicates either an OCR misread or a fabricated value.`);
  }
  if (raw.length < 3) {
    return failed('name_sanity', 'Name Field Sanity', 'medium', `The extracted name "${raw}" is suspiciously short (under 3 characters), which is unlikely to be a real full name.`);
  }
  if (raw.length > 50) {
    return failed('name_sanity', 'Name Field Sanity', 'medium', `The extracted name is suspiciously long (over 50 characters), which is unlikely to be a real name.`);
  }
  // Unusual repeated characters (e.g. "AAAAAA") — bad OCR or placeholder template.
  if (/(.)\1{4,}/.test(raw)) {
    return failed('name_sanity', 'Name Field Sanity', 'medium', `The extracted name "${raw}" contains a long run of repeated characters, which often indicates a bad OCR read or a placeholder/template document.`);
  }
  return passed('name_sanity', 'Name Field Sanity', `The extracted name "${raw}" looks plausible.`);
};

/** Rule e) Field completeness — informational, not a fraud signal. */
const checkCompleteness: ValidationRule = (fields) => {
  const all = Object.values(fields);
  const found = all.filter((f) => f.value !== null).length;
  const pct = Math.round((found / all.length) * 100);
  if (pct < 50) {
    return failed('completeness', 'Field Completeness', 'medium', `Only ${pct}% of expected fields were extracted. Low extraction confidence — manual review is recommended. This is likely a blurry or low-quality photo, not necessarily a fraudulent document.`);
  }
  return passed('completeness', 'Field Completeness', `${pct}% of expected fields were extracted.`);
};

/** All rules, in display order. */
export const RULES: ValidationRule[] = [
  checkDOBPlausibility,
  checkExpiryLogic,
  checkIDNumber,
  checkNameSanity,
  checkCompleteness,
];

/** Run every rule and collect results. Pure function, no side effects. */
export function runValidation(fields: ExtractedFields): ValidationResult[] {
  return RULES.map((rule) => {
    try {
      return rule(fields);
    } catch {
      // A rule must never crash the whole engine.
      return skipped('unknown', 'Unknown rule', 'Skipped — rule evaluation error.');
    }
  });
}
