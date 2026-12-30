/**
 * Plate generator types and defaults.
 * Cutout and stabilizer dimensions incorporate standard specifications referenced from
 * adamws/kle-ng (Copyright (c) 2025 adamws, MIT License) and
 * keebio/kb-plategen (Copyright (c) 2026 Keebio, MIT License).
 */

export type SwitchCutoutType =
  | 'mx'
  | 'mx-openable'
  | 'alps'
  | 'mx-alps'
  | 'choc-v1'
  | 'choc-cpg1350'
  | 'choc-cpg1232'
  | 'custom';

export type StabilizerCutoutType =
  | 'mx-large'
  | 'mx-tight'
  | 'choc'
  | 'custom'
  | 'none';

export interface PlateSettings {
  switchCutoutType: SwitchCutoutType;
  customSwitchWidth: number;
  customSwitchHeight: number;
  stabilizerType: StabilizerCutoutType;
  customStabWidth: number;
  customStabHeight: number;
  customStabOffsetY: number;
  kerf: number;
  filletRadius: number;
  stabilizerFilletRadius: number;
  mergeOverlaps: boolean;
  horizontalSpacing: number;
  verticalSpacing: number;
}

export const DEFAULT_PLATE_SETTINGS: PlateSettings = {
  switchCutoutType: 'mx',
  customSwitchWidth: 14,
  customSwitchHeight: 14,
  stabilizerType: 'mx-large',
  customStabWidth: 7,
  customStabHeight: 15,
  customStabOffsetY: -1.5,
  kerf: 0,
  filletRadius: 0.5,
  stabilizerFilletRadius: 0.5,
  mergeOverlaps: false,
  horizontalSpacing: 19.05,
  verticalSpacing: 19.05,
};

export interface CutoutSummary {
  keyId: string;
  centerXMm: number;
  centerYMm: number;
  rotationDeg: number;
  switchWidthMm: number;
  switchHeightMm: number;
  hasStabilizer: boolean;
  stabilizerVertical: boolean;
  stabilizerSpacingMm: number | null;
}

export interface PlateStats {
  keyCount: number;
  skippedCount: number;
  stabilizerCount: number;
  widthMm: number;
  heightMm: number;
  minXMm: number;
  minYMm: number;
  maxXMm: number;
  maxYMm: number;
}

export interface PlateBuildResult {
  svgPreview: string;
  svgDownload: string;
  dxfContent: string;
  stats: PlateStats;
  cutouts: CutoutSummary[];
  warnings: string[];
}
