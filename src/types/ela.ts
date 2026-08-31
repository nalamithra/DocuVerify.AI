// Phase 3 — Image forensics (Error Level Analysis) types

/** A grid block flagged as having an unusually high error level. */
export interface SuspiciousRegion {
  /** Grid cell row index (0-based). */
  row: number;
  /** Grid cell column index (0-based). */
  col: number;
  /** Pixel-space x of the block's top-left corner. */
  x: number;
  /** Pixel-space y of the block's top-left corner. */
  y: number;
  /** Block width in pixels. */
  width: number;
  /** Block height in pixels. */
  height: number;
  /** Average error-level brightness of this block (0-255). */
  avgBrightness: number;
  /** How many std deviations above the global mean this block sits. */
  zScore: number;
}

/** Full output of the ELA pipeline. */
export interface ELAResult {
  /** Data URL of the amplified ELA difference image (PNG). */
  elaImageDataUrl: string;
  /** Per-block average brightness used for region detection. */
  blockAverages: number[];
  /** Grid dimensions used (rows x cols). */
  gridRows: number;
  gridCols: number;
  /** Blocks flagged as suspicious outliers. */
  suspiciousRegions: SuspiciousRegion[];
  /** Overall tamper suspicion score 0-100 (100 = very likely tampered). */
  suspicionScore: number;
  /** Dimensions the ELA was computed at (after downscale). */
  width: number;
  height: number;
}
