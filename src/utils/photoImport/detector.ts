/**
 * OpenCV-based keyboard / switch plate photo detector (Experimental).
 * Supports optional 4-corner perspective correction, contour rectangle detection,
 * unit pitch estimation, 0.25u snapping, and conversion to KLC Key[] objects.
 */

import type { Key } from '../../types';
import { generateKeyId } from '../keyUtils';
import type { OpenCV } from './opencvLoader';
import {
  FULL_IMAGE_QUAD,
  type DetectedKey,
  type NormalizedPoint,
  type PhotoDetectOptions,
  type PhotoDetectionResult,
  type QuadCorners,
} from './types';

const MAX_WORKING_DIM = 1200;

export function snapQuarter(value: number): number {
  return Math.round(value * 4) / 4;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * q)));
  return sorted[idx];
}

function orderQuadPoints(pts: NormalizedPoint[]): QuadCorners {
  // TL = smallest x+y, BR = largest x+y, TR = largest x-y, BL = smallest x-y
  const sortedSum = [...pts].sort((a, b) => a.x + a.y - (b.x + b.y));
  const sortedDiff = [...pts].sort((a, b) => a.x - a.y - (b.x - b.y));
  const tl = sortedSum[0];
  const br = sortedSum[sortedSum.length - 1];
  const bl = sortedDiff[0];
  const tr = sortedDiff[sortedDiff.length - 1];
  return [tl, tr, br, bl];
}

/**
 * Render an HTMLImageElement onto a bounded working canvas for fast OpenCV processing.
 */
export function imageToWorkingCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const scale = Math.min(1, MAX_WORKING_DIM / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
  }
  return canvas;
}

/**
 * Auto-detect the largest 4-corner quadrilateral (e.g. a keyboard case or plate outline)
 * for optional perspective correction. Falls back to FULL_IMAGE_QUAD if none found.
 */
export function autoDetectQuad(cv: OpenCV, canvas: HTMLCanvasElement): { corners: QuadCorners; found: boolean } {
  const src = cv.imread(canvas);
  const gray = new cv.Mat();
  const blurred = new cv.Mat();
  const edges = new cv.Mat();
  const closed = new cv.Mat();
  const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5));
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();

  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blurred, new cv.Size(5, 5), 0);
    cv.Canny(blurred, edges, 40, 130);
    cv.morphologyEx(edges, closed, cv.MORPH_CLOSE, kernel);
    cv.findContours(closed, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

    const imgArea = canvas.width * canvas.height;
    let bestArea = 0;
    let bestPts: NormalizedPoint[] | null = null;

    for (let i = 0; i < contours.size(); i++) {
      const cnt = contours.get(i);
      const area = cv.contourArea(cnt);
      if (area < imgArea * 0.15 || area > imgArea * 0.98) {
        cnt.delete();
        continue;
      }
      const peri = cv.arcLength(cnt, true);
      const approx = new cv.Mat();
      cv.approxPolyDP(cnt, approx, 0.02 * peri, true);
      if (approx.rows === 4 && cv.isContourConvex(approx) && area > bestArea) {
        const pts: NormalizedPoint[] = [];
        for (let r = 0; r < 4; r++) {
          pts.push({
            x: Math.min(1, Math.max(0, approx.intPtr(r, 0)[0] / canvas.width)),
            y: Math.min(1, Math.max(0, approx.intPtr(r, 0)[1] / canvas.height)),
          });
        }
        bestArea = area;
        bestPts = pts;
      }
      approx.delete();
      cnt.delete();
    }

    if (bestPts) {
      return { corners: orderQuadPoints(bestPts), found: true };
    }
    return { corners: FULL_IMAGE_QUAD.map((p) => ({ ...p })) as QuadCorners, found: false };
  } finally {
    src.delete();
    gray.delete();
    blurred.delete();
    edges.delete();
    closed.delete();
    kernel.delete();
    contours.delete();
    hierarchy.delete();
  }
}

/**
 * Apply 4-corner perspective correction to a canvas and return a new warped canvas.
 */
export function warpPerspectiveCanvas(
  cv: OpenCV,
  sourceCanvas: HTMLCanvasElement,
  corners: QuadCorners,
): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const pts = corners.map((p) => ({ x: p.x * w, y: p.y * h }));
  const [tl, tr, br, bl] = pts;

  const topW = Math.hypot(tr.x - tl.x, tr.y - tl.y);
  const botW = Math.hypot(br.x - bl.x, br.y - bl.y);
  const leftH = Math.hypot(bl.x - tl.x, bl.y - tl.y);
  const rightH = Math.hypot(br.x - tr.x, br.y - tr.y);

  let outW = Math.max(64, Math.round(Math.max(topW, botW)));
  let outH = Math.max(64, Math.round(Math.max(leftH, rightH)));
  const scale = Math.min(1, MAX_WORKING_DIM / Math.max(outW, outH));
  outW = Math.max(64, Math.round(outW * scale));
  outH = Math.max(64, Math.round(outH * scale));

  const src = cv.imread(sourceCanvas);
  const dst = new cv.Mat();
  const srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
    tl.x, tl.y,
    tr.x, tr.y,
    br.x, br.y,
    bl.x, bl.y,
  ]);
  const dstTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
    0, 0,
    outW - 1, 0,
    outW - 1, outH - 1,
    0, outH - 1,
  ]);
  const M = cv.getPerspectiveTransform(srcTri, dstTri);

  try {
    cv.warpPerspective(src, dst, M, new cv.Size(outW, outH), cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar(255, 255, 255, 255));
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    cv.imshow(outCanvas, dst);
    return outCanvas;
  } finally {
    src.delete();
    dst.delete();
    srcTri.delete();
    dstTri.delete();
    M.delete();
  }
}

interface RawCandidate {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  area: number;
  rotationDeg: number;
  rectangularity: number;
}

function boxIoU(a: RawCandidate, b: RawCandidate): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  if (inter <= 0) return 0;
  const union = a.width * a.height + b.width * b.height - inter;
  return union > 0 ? inter / union : 0;
}

function normalizeMinAreaAngle(rawAngle: number, rectW: number, rectH: number): number {
  // OpenCV minAreaRect angle conventions vary across versions; normalize to [-45, 45]
  let angle = rawAngle;
  if (rectW < rectH && Math.abs(angle) > 45) {
    angle += 90;
  }
  while (angle > 45) angle -= 90;
  while (angle < -45) angle += 90;
  return Math.abs(angle) < 3.5 ? 0 : Math.round(angle);
}

function extractCandidatesFromBinary(
  cv: OpenCV,
  binary: OpenCV,
  imgArea: number,
  minRectScore: number,
): RawCandidate[] {
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  const candidates: RawCandidate[] = [];

  try {
    cv.findContours(binary, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
    const minArea = Math.max(64, imgArea * 0.0004);
    const maxArea = imgArea * 0.22;

    for (let i = 0; i < contours.size(); i++) {
      const cnt = contours.get(i);
      const area = cv.contourArea(cnt);
      if (area < minArea || area > maxArea) {
        cnt.delete();
        continue;
      }

      const br = cv.boundingRect(cnt);
      const aspect = br.width / Math.max(1, br.height);
      if (aspect < 0.35 || aspect > 10.5) {
        cnt.delete();
        continue;
      }

      const minRect = cv.minAreaRect(cnt);
      const minRectArea = Math.max(1, minRect.size.width * minRect.size.height);
      const rectangularity = area / minRectArea;

      if (rectangularity >= minRectScore) {
        const rot = normalizeMinAreaAngle(minRect.angle, minRect.size.width, minRect.size.height);
        candidates.push({
          x: br.x,
          y: br.y,
          width: br.width,
          height: br.height,
          cx: br.x + br.width / 2,
          cy: br.y + br.height / 2,
          area: br.width * br.height,
          rotationDeg: rot,
          rectangularity,
        });
      }
      cnt.delete();
    }
  } finally {
    contours.delete();
    hierarchy.delete();
  }

  return candidates;
}

function deduplicateCandidates(raw: RawCandidate[]): RawCandidate[] {
  // Prefer higher rectangularity, then slightly smaller (tighter) box when IoU is high
  const sorted = [...raw].sort((a, b) => {
    const scoreDiff = b.rectangularity - a.rectangularity;
    if (Math.abs(scoreDiff) > 0.08) return scoreDiff;
    return a.area - b.area;
  });

  const kept: RawCandidate[] = [];
  for (const cand of sorted) {
    let overlaps = false;
    for (const existing of kept) {
      if (boxIoU(cand, existing) > 0.45) {
        overlaps = true;
        break;
      }
      // Also drop a box completely contained inside an existing box if centers are very close
      const dx = Math.abs(cand.cx - existing.cx);
      const dy = Math.abs(cand.cy - existing.cy);
      if (dx < Math.min(cand.width, existing.width) * 0.35 && dy < Math.min(cand.height, existing.height) * 0.35) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) kept.push(cand);
  }
  return kept;
}

/**
 * Detect keyboard keys or plate cutouts on a canvas using OpenCV contours.
 */
export function detectKeysFromCanvas(
  cv: OpenCV,
  canvas: HTMLCanvasElement,
  options: PhotoDetectOptions,
): PhotoDetectionResult {
  const src = cv.imread(canvas);
  const gray = new cv.Mat();
  const blurred = new cv.Mat();
  const threshA = new cv.Mat();
  const threshB = new cv.Mat();
  const edges = new cv.Mat();
  const closedEdges = new cv.Mat();
  const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3));

  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blurred, new cv.Size(3, 3), 0);

    const sens = Math.min(10, Math.max(1, options.sensitivity));
    const minRectScore = Math.max(0.5, 0.78 - sens * 0.025);
    const blockSize = Math.max(11, (Math.round(Math.min(canvas.width, canvas.height) / 28) | 1));
    const cVal = Math.max(2, 12 - sens);

    // Strategy 1: Adaptive threshold (inverted) — great for dark outlines/cutouts on light background
    cv.adaptiveThreshold(blurred, threshA, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY_INV, blockSize, cVal);
    // Strategy 2: Adaptive threshold (normal) — great for light keycaps on dark background
    cv.adaptiveThreshold(blurred, threshB, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, blockSize, cVal);
    // Strategy 3: Canny edges + close — great for thin-stroke SVG/plate renders
    const cannyLow = Math.max(15, 70 - sens * 5);
    cv.Canny(blurred, edges, cannyLow, cannyLow * 2.5);
    cv.morphologyEx(edges, closedEdges, cv.MORPH_CLOSE, kernel);

    const imgArea = canvas.width * canvas.height;
    const candA = extractCandidatesFromBinary(cv, threshA, imgArea, minRectScore);
    const candB = extractCandidatesFromBinary(cv, threshB, imgArea, minRectScore);
    const candC = extractCandidatesFromBinary(cv, closedEdges, imgArea, minRectScore);

    // Pick the strongest set or merge Canny + best threshold
    const merged = deduplicateCandidates([...candC, ...(candA.length >= candB.length ? candA : candB)]);

    if (merged.length === 0) {
      return {
        keys: [],
        estimatedUnitPx: 0,
        inferredMode: options.mode === 'plate' ? 'plate' : 'keyboard',
        imageWidth: canvas.width,
        imageHeight: canvas.height,
      };
    }

    // Filter out extreme outlier sizes (e.g. tiny stabilizer cutouts vs main switch cutouts or huge frames)
    const heights = merged.map((c) => c.height);
    const medH = median(heights);
    const sizeFiltered = merged.filter((c) => {
      // Keep keys/cutouts whose height is within [0.55x, 2.6x] of median height,
      // and discard narrow vertical stabilizer slots when switch cutouts are present
      if (c.height < medH * 0.55 || c.height > medH * 2.6) return false;
      if (c.width < medH * 0.65) return false;
      return true;
    });

    const active = sizeFiltered.length > 0 ? sizeFiltered : merged;
    const activeMedH = median(active.map((c) => c.height));

    // Estimate 1u pitch from nearest horizontal neighbors on the same row
    const neighborDxs: number[] = [];
    for (let i = 0; i < active.length; i++) {
      let bestDx = Infinity;
      for (let j = 0; j < active.length; j++) {
        if (i === j) continue;
        const dy = Math.abs(active[j].cy - active[i].cy);
        if (dy > activeMedH * 0.45) continue;
        const dx = active[j].cx - active[i].cx;
        if (dx > activeMedH * 0.85 && dx < activeMedH * 2.3 && dx < bestDx) {
          bestDx = dx;
        }
      }
      if (Number.isFinite(bestDx)) neighborDxs.push(bestDx);
    }

    const pitchCandidate = neighborDxs.length >= 3 ? quantile(neighborDxs, 0.35) : activeMedH;
    const estimatedUnitPx = Math.max(12, pitchCandidate);

    // Infer whether this looks like a plate (square cutouts smaller than pitch: ~14/19.05 = 0.735)
    // or a keyboard photo (keycaps nearly filling pitch: >= 0.82)
    const squareRatio = activeMedH / estimatedUnitPx;
    const inferredMode: 'keyboard' | 'plate' =
      options.mode === 'auto'
        ? squareRatio < 0.82
          ? 'plate'
          : 'keyboard'
        : options.mode;

    // Sort top-to-bottom, left-to-right for stable numbering
    const rowBucket = Math.max(8, estimatedUnitPx * 0.45);
    active.sort((a, b) => {
      const rowA = Math.round(a.cy / rowBucket);
      const rowB = Math.round(b.cy / rowBucket);
      if (rowA !== rowB) return rowA - rowB;
      return a.cx - b.cx;
    });

    const minCx = Math.min(...active.map((c) => c.cx));
    const minCy = Math.min(...active.map((c) => c.cy));

    const detectedKeys: DetectedKey[] = active.map((c, idx) => {
      let widthU = 1;
      let heightU = 1;

      if (inferredMode === 'keyboard') {
        widthU = Math.max(1, snapQuarter(c.width / estimatedUnitPx));
        heightU = Math.max(1, snapQuarter(c.height / estimatedUnitPx));
      } else {
        // Plate cutouts are usually 14x14mm regardless of keycap width; keep 1u unless clearly wider/taller
        widthU = c.width > estimatedUnitPx * 1.3 ? snapQuarter(c.width / estimatedUnitPx) : 1;
        heightU = c.height > estimatedUnitPx * 1.3 ? snapQuarter(c.height / estimatedUnitPx) : 1;
      }

      const xU = Math.max(0, snapQuarter((c.cx - minCx) / estimatedUnitPx - (widthU - 1) / 2));
      const yU = Math.max(0, snapQuarter((c.cy - minCy) / estimatedUnitPx - (heightU - 1) / 2));

      return {
        id: `det_${idx + 1}`,
        bbox: {
          x: c.x,
          y: c.y,
          width: c.width,
          height: c.height,
        },
        xU,
        yU,
        widthU,
        heightU,
        rotationDeg: c.rotationDeg,
        included: true,
      };
    });

    return {
      keys: detectedKeys,
      estimatedUnitPx: Math.round(estimatedUnitPx * 10) / 10,
      inferredMode,
      imageWidth: canvas.width,
      imageHeight: canvas.height,
    };
  } finally {
    src.delete();
    gray.delete();
    blurred.delete();
    threshA.delete();
    threshB.delete();
    edges.delete();
    closedEdges.delete();
    kernel.delete();
  }
}

/**
 * Convert reviewed/included DetectedKey[] into KLC Key[] objects.
 */
export function detectedKeysToKlcKeys(detected: DetectedKey[], yOffsetU = 0): Key[] {
  return detected
    .filter((d) => d.included)
    .map((d) => ({
      id: generateKeyId(),
      x: d.xU,
      y: d.yU + yOffsetU,
      width: d.widthU,
      height: d.heightU,
      ...(d.rotationDeg !== 0
        ? {
            rotation_angle: d.rotationDeg,
            rotation_x: d.xU + d.widthU / 2,
            rotation_y: d.yU + yOffsetU + d.heightU / 2,
          }
        : {}),
      labels: [],
      color: '#cccccc',
      profile: 'DCS',
    }));
}
