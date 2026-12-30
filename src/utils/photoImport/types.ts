export type PhotoDetectMode = 'auto' | 'keyboard' | 'plate';

export interface NormalizedPoint {
  /** Normalized 0..1 image X */
  x: number;
  /** Normalized 0..1 image Y */
  y: number;
}

export type QuadCorners = [
  NormalizedPoint, // Top-Left
  NormalizedPoint, // Top-Right
  NormalizedPoint, // Bottom-Right
  NormalizedPoint, // Bottom-Left
];

export const FULL_IMAGE_QUAD: QuadCorners = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

export interface PhotoDetectOptions {
  mode: PhotoDetectMode;
  /** 1 (conservative) to 10 (sensitive), default 5 */
  sensitivity: number;
}

export interface DetectedKey {
  id: string;
  /** Pixel bounding box in the processed (warped or original) canvas */
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  /** Estimated layout position in key units (snapped to 0.25u) */
  xU: number;
  yU: number;
  widthU: number;
  heightU: number;
  /** Estimated rotation in degrees (0 if near-axis-aligned) */
  rotationDeg: number;
  /** Whether user wants to include this key on import */
  included: boolean;
}

export interface PhotoDetectionResult {
  keys: DetectedKey[];
  estimatedUnitPx: number;
  inferredMode: 'keyboard' | 'plate';
  imageWidth: number;
  imageHeight: number;
}
