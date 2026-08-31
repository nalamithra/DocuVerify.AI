// Phase 3 — Error Level Analysis (ELA) image forensics pipeline.
//
// ELA is a real digital forensics technique: re-compress an image at a known
// JPEG quality and compare it pixel-by-pixel to the original. Regions that
// were edited AFTER the original JPEG compression show a different error level
// (they appear brighter in the ELA map) because they have been compressed a
// different number of times than the surrounding, untouched pixels.
//
// Everything runs client-side via the Canvas API — no backend needed.

import type { ELAResult, SuspiciousRegion } from '@/types/ela';

const MAX_SIDE = 1500; // downscale very large images to keep processing fast
const GRID_ROWS = 8;
const GRID_COLS = 8;
const STD_DEV_THRESHOLD = 2; // flag blocks > 2 std devs above the mean

/**
 * Load a File into an HTMLImageElement.
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for ELA.'));
    img.src = src;
  });
}

/**
 * Draw an image onto a canvas, downscaling so the longest side <= maxSide.
 * Returns the canvas and the drawing dimensions.
 */
function drawToCanvas(
  img: HTMLImageElement,
  maxSide: number,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxSide / Math.max(natW, natH));
  const width = Math.max(1, Math.round(natW * scale));
  const height = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, width, height);
  return { canvas, width, height };
}

/**
 * Render a canvas's content to a JPEG data URL at the given quality.
 * quality=0.9 is the standard ELA baseline: high enough that untampered
 * regions barely change, but low enough that previously-recompressed
 * (edited) regions show a measurable difference.
 */
function canvasToJpegDataUrl(canvas: HTMLCanvasElement, quality: number): string {
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * The core ELA computation.
 *
 * Math: for every pixel we compute |R_orig - R_recompressed| + |G - G| + |B - B|
 * (the L1 distance across the three channels), then multiply by scaleFactor so
 * subtle differences become visible. A scale factor of ~12 is a common choice
 * — it amplifies the typically small per-pixel deltas into a 0-255 brightness
 * range without saturating the entire image.
 *
 * We also accumulate per-block sums here (one pass) to avoid a second full
 * pixel traversal later when detecting suspicious regions.
 */
function computeElaAndBlocks(
  originalData: ImageData,
  recompressedData: ImageData,
  width: number,
  height: number,
  scaleFactor: number,
): { elaPixels: Uint8ClampedArray; blockSums: number[]; blockCounts: number[] } {
  const elaPixels = new Uint8ClampedArray(width * height * 4);
  const numBlocks = GRID_ROWS * GRID_COLS;
  const blockSums = new Array<number>(numBlocks).fill(0);
  const blockCounts = new Array<number>(numBlocks).fill(0);

  const blockW = width / GRID_COLS;
  const blockH = height / GRID_ROWS;

  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    // Absolute RGB difference — L1 norm across channels.
    const dr = Math.abs(originalData.data[o] - recompressedData.data[o]);
    const dg = Math.abs(originalData.data[o + 1] - recompressedData.data[o + 1]);
    const db = Math.abs(originalData.data[o + 2] - recompressedData.data[o + 2]);
    const diff = (dr + dg + db) * scaleFactor;

    // Clamp into a visible 0-255 grayscale brightness.
    const val = Math.min(255, diff);
    elaPixels[o] = val;
    elaPixels[o + 1] = val;
    elaPixels[o + 2] = val;
    elaPixels[o + 3] = 255;

    // Accumulate into the grid block this pixel belongs to.
    const px = i % width;
    const py = Math.floor(i / width);
    const col = Math.min(GRID_COLS - 1, Math.floor(px / blockW));
    const row = Math.min(GRID_ROWS - 1, Math.floor(py / blockH));
    const blockIdx = row * GRID_COLS + col;
    blockSums[blockIdx] += val;
    blockCounts[blockIdx] += 1;
  }

  return { elaPixels, blockSums, blockCounts };
}

/**
 * Calculate an overall tamper suspicion score (0-100) from per-block averages.
 *
 * Logic: a uniformly-compressed (untampered) image has low variance across
 * blocks. More flagged blocks and higher z-scores push the score up.
 *
 * - Count how many blocks exceed the std-dev threshold.
 * - Weight by how far above the mean they are.
 * - Normalize to 0-100.
 */
export function calculateSuspicionScore(blockAverages: number[]): number {
  if (blockAverages.length === 0) return 0;

  const mean = blockAverages.reduce((a, b) => a + b, 0) / blockAverages.length;
  const variance =
    blockAverages.reduce((s, v) => s + (v - mean) ** 2, 0) / blockAverages.length;
  const std = Math.sqrt(variance) || 1; // guard against divide-by-zero

  let flaggedSum = 0;
  let flaggedCount = 0;
  for (const v of blockAverages) {
    const z = (v - mean) / std;
    if (z > STD_DEV_THRESHOLD) {
      flaggedCount++;
      // Accumulate how far beyond the threshold each flagged block is.
      flaggedSum += z - STD_DEV_THRESHOLD;
    }
  }

  // Base score from the proportion of flagged blocks.
  const proportionScore = (flaggedCount / blockAverages.length) * 60;
  // Bonus from magnitude: each extra std-dev beyond threshold adds a bit.
  const magnitudeScore = Math.min(40, flaggedSum * 8);

  return Math.round(Math.min(100, Math.max(0, proportionScore + magnitudeScore)));
}

/**
 * Run the full ELA pipeline on an uploaded image file.
 *
 * @param imageFile  the original uploaded image
 * @param quality    JPEG re-compression quality (0.9 is the ELA standard baseline)
 * @param scaleFactor amplification applied to per-pixel differences (12x typical)
 */
export async function generateELA(
  imageFile: File,
  quality: number = 0.9,
  scaleFactor: number = 12,
): Promise<ELAResult> {
  // Step 1: load the original image.
  const originalUrl = URL.createObjectURL(imageFile);
  let img: HTMLImageElement;
  try {
    img = await loadImage(originalUrl);
  } finally {
    URL.revokeObjectURL(originalUrl);
  }

  // Draw (downscaled) original onto canvas #1 and grab its pixels.
  const { canvas: c1, width, height } = drawToCanvas(img, MAX_SIDE);
  const ctx1 = c1.getContext('2d')!;
  const originalData = ctx1.getImageData(0, 0, width, height);

  // Step 2: re-compress at the fixed ELA quality baseline.
  const jpegDataUrl = canvasToJpegDataUrl(c1, quality);
  const recompressedImg = await loadImage(jpegDataUrl);

  // Step 3: draw the recompressed image onto canvas #2 at the same size.
  const c2 = document.createElement('canvas');
  c2.width = width;
  c2.height = height;
  const ctx2 = c2.getContext('2d')!;
  ctx2.drawImage(recompressedImg, 0, 0, width, height);
  const recompressedData = ctx2.getImageData(0, 0, width, height);

  // Step 4 & 5: pixel-wise difference, amplified, plus per-block accumulation.
  const { elaPixels, blockSums, blockCounts } = computeElaAndBlocks(
    originalData,
    recompressedData,
    width,
    height,
    scaleFactor,
  );

  // Render the ELA difference image onto canvas #3 -> data URL.
  const c3 = document.createElement('canvas');
  c3.width = width;
  c3.height = height;
  const ctx3 = c3.getContext('2d')!;
  ctx3.putImageData(new ImageData(elaPixels, width, height), 0, 0);
  const elaImageDataUrl = c3.toDataURL('image/png');

  // Step: compute per-block averages.
  const blockAverages = blockSums.map((s, i) =>
    blockCounts[i] > 0 ? s / blockCounts[i] : 0,
  );

  // Detect suspicious regions (blocks > N std devs above mean).
  const mean = blockAverages.reduce((a, b) => a + b, 0) / blockAverages.length;
  const variance =
    blockAverages.reduce((s, v) => s + (v - mean) ** 2, 0) / blockAverages.length;
  const std = Math.sqrt(variance) || 1;

  const blockW = width / GRID_COLS;
  const blockH = height / GRID_ROWS;
  const suspiciousRegions: SuspiciousRegion[] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const idx = r * GRID_COLS + c;
      const v = blockAverages[idx];
      const z = std > 0 ? (v - mean) / std : 0;
      if (z > STD_DEV_THRESHOLD) {
        suspiciousRegions.push({
          row: r,
          col: c,
          x: Math.round(c * blockW),
          y: Math.round(r * blockH),
          width: Math.round(blockW),
          height: Math.round(blockH),
          avgBrightness: v,
          zScore: z,
        });
      }
    }
  }

  const suspicionScore = calculateSuspicionScore(blockAverages);

  return {
    elaImageDataUrl,
    blockAverages,
    gridRows: GRID_ROWS,
    gridCols: GRID_COLS,
    suspiciousRegions,
    suspicionScore,
    width,
    height,
  };
}
