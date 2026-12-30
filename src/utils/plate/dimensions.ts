/**
 * Switch and stabilizer cutout dimension tables (mm).
 * Adapted from adamws/kle-ng (Copyright (c) 2025 adamws, MIT License)
 * and keebio/kb-plategen (Copyright (c) 2026 Keebio, MIT License).
 */

import type { SwitchCutoutType, StabilizerCutoutType } from './types';

export interface SwitchCutoutOption {
  id: SwitchCutoutType;
  label: string;
  description: string;
  width: number;
  height: number;
}

export const SWITCH_CUTOUT_OPTIONS: SwitchCutoutOption[] = [
  { id: 'mx', label: 'Cherry MX (14 × 14 mm)', description: 'Standard Cherry MX square cutout', width: 14, height: 14 },
  { id: 'mx-openable', label: 'Cherry MX Openable', description: '14 × 14 mm with 4 side notches for switch-top opening', width: 14, height: 14 },
  { id: 'alps', label: 'Alps SKCM/SKCL (15.5 × 12.8 mm)', description: 'Standard Alps rectangular cutout', width: 15.5, height: 12.8 },
  { id: 'mx-alps', label: 'MX / Alps Hybrid', description: 'Combined MX (14 × 14) and Alps (15.5 × 12.8) cutout', width: 15.5, height: 14 },
  { id: 'choc-v1', label: 'Kailh Choc V1 Spec (13.8 × 13.8 mm)', description: 'Official Kailh Choc V1 datasheet cutout', width: 13.8, height: 13.8 },
  { id: 'choc-cpg1350', label: 'Kailh Choc CPG1350 (14 × 14 mm)', description: 'KLE NG Choc CPG1350 variant', width: 14, height: 14 },
  { id: 'choc-cpg1232', label: 'Kailh Choc Mini CPG1232 (13.7 × 12.7 mm)', description: 'KLE NG Choc Mini variant', width: 13.7, height: 12.7 },
  { id: 'custom', label: 'Custom Rectangle', description: 'Custom width × height in mm', width: 14, height: 14 },
];

export interface StabilizerOption {
  id: StabilizerCutoutType;
  label: string;
  description: string;
}

export const STABILIZER_OPTIONS: StabilizerOption[] = [
  { id: 'mx-large', label: 'MX Large (7 × 15 mm)', description: 'Standard Cherry MX plate/PCB stabilizer cutout' },
  { id: 'mx-tight', label: 'MX Normal / Tight (6.75 × 14 mm)', description: 'Tighter Cherry MX stabilizer cutout' },
  { id: 'choc', label: 'Kailh Choc V1', description: 'Choc V1 stepped stabilizer cutout' },
  { id: 'custom', label: 'Custom Rectangle', description: 'Custom stabilizer pad width, height, and Y offset' },
  { id: 'none', label: 'None', description: 'No stabilizer cutouts' },
];

/** MX Openable notch dimensions (mm) */
export const MX_OPENABLE_NOTCH = {
  width: 0.8,
  height: 3.1,
  offsetY: 4.45,
} as const;

/** MX stabilizer pad dimensions (mm); centerY relative to switch center (+Y up in maker.js) */
export const MX_LARGE_STAB = { width: 7, height: 15, centerY: -1.5 } as const;
export const MX_TIGHT_STAB = { width: 6.75, height: 14, centerY: -1.0 } as const;

/**
 * Half center-to-center stabilizer spacing (mm) for Cherry MX stabilizers.
 * Matches adamws/kle-ng plate-dimensions.ts.
 */
export function getMxStabilizerSpacingMm(keySizeU: number): number | null {
  if (keySizeU >= 8) return 66.675;
  if (keySizeU >= 7) return 57.15;
  if (keySizeU >= 6.25) return 50;
  if (keySizeU >= 6) return 47.625;
  if (keySizeU >= 3) return 19.05;
  if (keySizeU >= 2) return 11.938;
  return null;
}

/**
 * Half center-to-center stabilizer spacing (mm) for Kailh Choc V1 stabilizers.
 * Matches keebio/kb-plategen StabilizerCutout.ts.
 */
export function getChocStabilizerSpacingMm(keySizeU: number): number | null {
  if (keySizeU >= 8) return 66.675;
  if (keySizeU >= 7) return 57.15;
  if (keySizeU >= 6.25) return 50;
  if (keySizeU >= 6) return 47.625;
  if (Math.abs(keySizeU - 5.5) < 0.01) return 38;
  if (keySizeU >= 3) return 19.05;
  if (keySizeU >= 2) return 12;
  return null;
}

export function getSwitchBaseDimensions(
  type: SwitchCutoutType,
  customWidth: number,
  customHeight: number,
): { width: number; height: number } {
  switch (type) {
    case 'mx':
    case 'mx-openable':
    case 'choc-cpg1350':
      return { width: 14, height: 14 };
    case 'alps':
      return { width: 15.5, height: 12.8 };
    case 'mx-alps':
      return { width: 15.5, height: 14 };
    case 'choc-v1':
      return { width: 13.8, height: 13.8 };
    case 'choc-cpg1232':
      return { width: 13.7, height: 12.7 };
    case 'custom':
      return {
        width: clampPositive(customWidth, 14, 1, 50),
        height: clampPositive(customHeight, 14, 1, 50),
      };
  }
}

export function clampPositive(value: number, fallback: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}
