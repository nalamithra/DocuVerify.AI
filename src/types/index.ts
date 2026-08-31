// Core data structures for DocuVerify AI Phase 1

/** Confidence level bucket, derived from Tesseract word/line confidence scores. */
export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'none';

/** A single extracted field with its value and OCR confidence metadata. */
export interface ExtractedField {
  label: string;
  value: string | null;
  confidence: number | null; // 0-100 from Tesseract, null when no match
  confidenceLevel: ConfidenceLevel;
}

/** All fields we attempt to pull out of the raw OCR text. */
export interface ExtractedFields {
  name: ExtractedField;
  dob: ExtractedField;
  idNumber: ExtractedField;
  gender: ExtractedField;
  expiryDate: ExtractedField;
}

/** Raw OCR output returned by the useOCR hook. */
export interface OCRResult {
  text: string;
  confidence: number; // overall page-level confidence 0-100
}

/** Status the OCR hook surfaces to the UI. */
export type OCRStatus = 'idle' | 'loading' | 'recognizing' | 'done' | 'error';
