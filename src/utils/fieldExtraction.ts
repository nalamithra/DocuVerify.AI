import {
  type ExtractedField,
  type ExtractedFields,
  type ConfidenceLevel,
} from '@/types';

/**
 * Map a 0-100 Tesseract confidence score to a Low/Medium/High bucket.
 * Thresholds are intentionally conservative: OCR on phone photos of IDs is
 * noisy, so anything below 60 is treated as low confidence.
 */
export function bucketConfidence(score: number | null): ConfidenceLevel {
  if (score === null) return 'none';
  if (score >= 75) return 'high';
  if (score >= 60) return 'medium';
  return 'low';
}

/** Build an ExtractedField record from a raw value + confidence score. */
function field(
  label: string,
  value: string | null,
  confidence: number | null,
): ExtractedField {
  return {
    label,
    value,
    confidence,
    confidenceLevel: bucketConfidence(confidence),
  };
}

// Regex: matches DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (also 2-digit years).
const DATE_RE = /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/;

// Labels that often sit next to a DOB on identity documents.
const DOB_LABEL_RE = /\b(?:dob|date\s*of\s*birth|d\.?o\.?b\.?)\b[:\s]*/i;

// Labels that mark an expiry / validity date.
const EXPIRY_LABEL_RE =
  /\b(?:exp(?:iry|ires)?|valid\s*(?:until|thru|through|upto)|valid\s*to)\b[:\s]*/i;

// Typical ID numbers: 8-16 chars, mixed alphanumerics, at least one digit.
const ID_RE = /\b([A-Z0-9]{8,16})\b/;

// Known labels we should never treat as a person's name.
const LABEL_WORDS = new Set([
  'NAME',
  'DOB',
  'DATE',
  'OF',
  'BIRTH',
  'SEX',
  'GENDER',
  'MALE',
  'FEMALE',
  'EXPIRY',
  'EXPIRES',
  'VALID',
  'UNTIL',
  'THRU',
  'GOVT',
  'GOVERNMENT',
  'INDIA',
  'BHARAT',
  'LICENSE',
  'LICENCE',
  'IDENTITY',
  'CARD',
  'ID',
  'NATIONAL',
  'REPUBLIC',
  'DEPARTMENT',
  'TRANSPORT',
  'ISSUE',
  'AUTHORITY',
  'SIGNATURE',
  'BLOOD',
  'GROUP',
  'ADDRESS',
]);

/**
 * Extract a name. Strategy:
 *  1. Look for an explicit "Name:" label and take the remainder of the line.
 *  2. Otherwise pick the longest ALL-CAPS line that isn't a known label word
 *     and looks like a human name (>= 2 tokens, mostly letters).
 */
export function extractName(text: string): { value: string | null; confidence: number | null } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // 1. Label-based extraction.
  for (const line of lines) {
    const m = line.match(/^\s*name\b[:\-\s]+(.+)$/i);
    if (m && m[1].trim().length >= 2) {
      const name = m[1].trim().replace(/[^A-Za-z\s.'-]/g, '').trim();
      if (name.length >= 2) {
        return { value: name, confidence: 80 };
      }
    }
  }

  // 2. Heuristic: longest all-caps line that isn't a known label.
  let best: { value: string; len: number } | null = null;
  for (const line of lines) {
    const cleaned = line.replace(/[^A-Za-z\s]/g, '').trim();
    if (cleaned.length < 3) continue;
    // Must be all caps (allow spaces) to look like a printed name field.
    if (!/^[A-Z\s]+$/.test(cleaned)) continue;
    const tokens = cleaned.split(/\s+/).filter((t) => t.length > 0);
    if (tokens.length < 2 || tokens.length > 5) continue;
    if (tokens.every((t) => LABEL_WORDS.has(t))) continue;
    if (!best || cleaned.length > best.len) {
      best = { value: cleaned, len: cleaned.length };
    }
  }
  if (best) return { value: best.value, confidence: 65 };
  return { value: null, confidence: null };
}

/**
 * Extract a date of birth. Looks for a date near a DOB label, otherwise
 * returns null rather than guessing (a random date is usually wrong).
 */
export function extractDOB(text: string): { value: string | null; confidence: number | null } {
  // Search for a DOB label followed (on the same or next chunk) by a date.
  const labeled = text.match(new RegExp(DOB_LABEL_RE.source + DATE_RE.source, 'i'));
  if (labeled) {
    return { value: normalizeDate(labeled), confidence: 75 };
  }
  // Fall back: a date on a line that contains the word "birth".
  for (const line of text.split(/\r?\n/)) {
    if (/birth/i.test(line)) {
      const m = line.match(DATE_RE);
      if (m) return { value: normalizeDate(m), confidence: 65 };
    }
  }
  return { value: null, confidence: null };
}

/**
 * Extract an expiry date. Only returns a match when a validity/expiry label
 * is nearby, to avoid pulling a DOB or issue date by accident.
 */
export function extractExpiryDate(text: string): { value: string | null; confidence: number | null } {
  const labeled = text.match(new RegExp(EXPIRY_LABEL_RE.source + DATE_RE.source, 'i'));
  if (labeled) {
    return { value: normalizeDate(labeled), confidence: 75 };
  }
  for (const line of text.split(/\r?\n/)) {
    if (/exp|valid/i.test(line)) {
      const m = line.match(DATE_RE);
      if (m) return { value: normalizeDate(m), confidence: 65 };
    }
  }
  return { value: null, confidence: null };
}

/**
 * Extract an ID number. Looks for an 8-16 char alphanumeric token, preferring
 * tokens that sit near an "ID"/"No"/"Number" label and contain at least one
 * digit and one letter.
 */
export function extractIDNumber(text: string): { value: string | null; confidence: number | null } {
  const candidates = Array.from(text.matchAll(new RegExp(ID_RE.source, 'g')))
    .map((m) => m[1])
    .filter((c) => /[0-9]/.test(c) && /[A-Z]/.test(c));

  // Prefer ones near an ID/No label.
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    if (/\b(?:id|no\.?|number|card)\b/i.test(line)) {
      const m = line.match(new RegExp('[A-Z0-9]{8,16}'));
      if (m && /[0-9]/.test(m[0]) && /[A-Z]/.test(m[0])) {
        return { value: m[0], confidence: 70 };
      }
    }
  }
  if (candidates.length > 0) {
    return { value: candidates[0], confidence: 55 };
  }
  return { value: null, confidence: null };
}

/** Extract gender: looks for standalone M/F or Male/Female tokens. */
export function extractGender(text: string): { value: string | null; confidence: number | null } {
  // Explicit word forms first (higher confidence).
  if (/\b(female)\b/i.test(text)) return { value: 'Female', confidence: 80 };
  if (/\b(male)\b/i.test(text)) return { value: 'Male', confidence: 80 };
  // Single-letter forms, but must be standalone to avoid matching inside words.
  const m = text.match(/\b([MF])\b/);
  if (m) {
    return { value: m[1] === 'M' ? 'Male' : 'Female', confidence: 60 };
  }
  return { value: null, confidence: null };
}

/** Run all extractors and assemble the ExtractedFields record. */
export function extractAllFields(text: string): ExtractedFields {
  const name = extractName(text);
  const dob = extractDOB(text);
  const idNumber = extractIDNumber(text);
  const gender = extractGender(text);
  const expiryDate = extractExpiryDate(text);

  return {
    name: field('Name', name.value, name.confidence),
    dob: field('Date of Birth', dob.value, dob.confidence),
    idNumber: field('ID Number', idNumber.value, idNumber.confidence),
    gender: field('Gender', gender.value, gender.confidence),
    expiryDate: field('Expiry Date', expiryDate.value, expiryDate.confidence),
  };
}

/** Normalize a date regex match (groups 1-3 = day/month/year) into DD/MM/YYYY. */
function normalizeDate(m: RegExpMatchArray): string {
  let [, d, mo, y] = m;
  if (y.length === 2) y = `20${y}`; // assume 2000s for 2-digit years
  return `${d.padStart(2, '0')}/${mo.padStart(2, '0')}/${y}`;
}
