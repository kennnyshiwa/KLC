/**
 * Pure keyboard switch plate generator using maker.js.
 * Produces millimeter-accurate SVG and DXF cutouts directly from KLC layout keys.
 *
 * Cutout geometry and stabilizer spacing incorporate references from:
 * - adamws/kle-ng (Copyright (c) 2025 adamws, MIT License)
 * - keebio/kb-plategen (Copyright (c) 2026 Keebio, MIT License)
 */

import type MakerJs from 'makerjs';
import type { Key } from '../../types';
import { getBAEMountMarkers, getKeyMountMarkers } from '../keyUtils';
import {
  MX_LARGE_STAB,
  MX_OPENABLE_NOTCH,
  MX_TIGHT_STAB,
  clampPositive,
  getChocStabilizerSpacingMm,
  getMxStabilizerSpacingMm,
  getSwitchBaseDimensions,
} from './dimensions';
import { getMakerJs } from './makerLoader';
import type {
  CutoutSummary,
  PlateBuildResult,
  PlateSettings,
  StabilizerCutoutType,
  SwitchCutoutType,
} from './types';

const MIN_FEATURE_MM = 0.5;

function roundMm(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Create a centered rectangle (or rounded rectangle) at the origin with per-side kerf compensation.
 * Positive kerf shrinks the cutout by kerf/2 on every edge (total width/height reduced by kerf).
 */
function createCenteredRect(
  makerjs: typeof MakerJs,
  width: number,
  height: number,
  filletRadius: number,
  kerf: number,
): MakerJs.IModel {
  const w = Math.max(MIN_FEATURE_MM, width - kerf);
  const h = Math.max(MIN_FEATURE_MM, height - kerf);
  const maxFillet = Math.min(w, h) / 2 - 0.001;
  const r = Math.max(0, Math.min(filletRadius, maxFillet));
  const rect = r > 0.001 ? new makerjs.models.RoundRectangle(w, h, r) : new makerjs.models.Rectangle(w, h);
  return makerjs.model.move(rect, [-w / 2, -h / 2]);
}

function createSwitchCutoutModel(
  makerjs: typeof MakerJs,
  type: SwitchCutoutType,
  filletRadius: number,
  kerf: number,
  customWidth: number,
  customHeight: number,
): MakerJs.IModel {
  const base = getSwitchBaseDimensions(type, customWidth, customHeight);

  if (type === 'mx-openable') {
    const notchMaxFillet = Math.max(0, (MX_OPENABLE_NOTCH.width - kerf) / 2 - 0.001);
    const r = Math.max(0, Math.min(filletRadius, notchMaxFillet));
    let cutout = createCenteredRect(makerjs, base.width, base.height, r, kerf);
    const sideWidth = base.width + MX_OPENABLE_NOTCH.width * 2; // 15.6 mm
    const topNotch = createCenteredRect(makerjs, sideWidth, MX_OPENABLE_NOTCH.height, r, kerf);
    const bottomNotch = createCenteredRect(makerjs, sideWidth, MX_OPENABLE_NOTCH.height, r, kerf);
    makerjs.model.moveRelative(topNotch, [0, MX_OPENABLE_NOTCH.offsetY]);
    makerjs.model.moveRelative(bottomNotch, [0, -MX_OPENABLE_NOTCH.offsetY]);
    cutout = makerjs.model.combineUnion(cutout, topNotch);
    cutout = makerjs.model.combineUnion(cutout, bottomNotch);
    return cutout;
  }

  if (type === 'mx-alps') {
    const mx = createCenteredRect(makerjs, 14, 14, filletRadius, kerf);
    const alps = createCenteredRect(makerjs, 15.5, 12.8, filletRadius, kerf);
    return makerjs.model.combineUnion(mx, alps);
  }

  return createCenteredRect(makerjs, base.width, base.height, filletRadius, kerf);
}

function createChocSingleStabPad(
  makerjs: typeof MakerJs,
  filletRadius: number,
  kerf: number,
): MakerJs.IModel {
  const part1 = createCenteredRect(makerjs, 6.3, 6.85, filletRadius, kerf);
  makerjs.model.moveRelative(part1, [0, 0.375]);
  const part2 = createCenteredRect(makerjs, 3.6, 8.45, filletRadius, kerf);
  makerjs.model.moveRelative(part2, [0, 4.225]);
  return makerjs.model.combineUnion(part1, part2);
}

function createStabilizerModel(
  makerjs: typeof MakerJs,
  stabType: StabilizerCutoutType,
  keySizeU: number,
  isVertical: boolean,
  filletRadius: number,
  kerf: number,
  customWidth: number,
  customHeight: number,
  customOffsetY: number,
): { model: MakerJs.IModel; spacingMm: number } | null {
  if (stabType === 'none' || keySizeU < 2) return null;

  const spacingMm =
    stabType === 'choc'
      ? getChocStabilizerSpacingMm(keySizeU)
      : getMxStabilizerSpacingMm(keySizeU);
  if (spacingMm === null) return null;

  let leftPad: MakerJs.IModel;
  let rightPad: MakerJs.IModel;
  let centerY = 0;

  if (stabType === 'choc') {
    leftPad = createChocSingleStabPad(makerjs, filletRadius, kerf);
    rightPad = createChocSingleStabPad(makerjs, filletRadius, kerf);
    centerY = 0;
  } else {
    const dims =
      stabType === 'mx-tight'
        ? MX_TIGHT_STAB
        : stabType === 'custom'
          ? {
              width: clampPositive(customWidth, 7, 1, 30),
              height: clampPositive(customHeight, 15, 1, 30),
              centerY: Number.isFinite(customOffsetY) ? customOffsetY : -1.5,
            }
          : MX_LARGE_STAB;
    leftPad = createCenteredRect(makerjs, dims.width, dims.height, filletRadius, kerf);
    rightPad = createCenteredRect(makerjs, dims.width, dims.height, filletRadius, kerf);
    centerY = dims.centerY;
  }

  makerjs.model.moveRelative(leftPad, [-spacingMm, centerY]);
  makerjs.model.moveRelative(rightPad, [spacingMm, centerY]);

  const stabModel: MakerJs.IModel = {
    models: {
      left: leftPad,
      right: rightPad,
    },
  };

  if (isVertical) {
    makerjs.model.rotate(stabModel, -90, [0, 0]);
  }

  return { model: stabModel, spacingMm };
}

/**
 * Determine the local switch center (in key units relative to primary rect origin)
 * and stabilizer orientation/size for a key, reusing KLC's keyUtils mount detection
 * for ISO Enter, Big Ass Enter (BAE), mini-ISO, and vertical keys.
 */
function resolveKeyMountGeometry(key: Key): {
  localSwitchX: number;
  localSwitchY: number;
  stabSizeU: number | null;
  stabVertical: boolean;
} {
  const w = key.width || 1;
  const h = key.height || 1;

  // Big Ass Enter: match KLE NG by placing the switch at the center of the
  // upper 1.5u x 2u rectangle with vertical 2u stabilizers. Derive this from
  // the silhouette so BAE keys serialized with the lower rectangle first
  // (including KLC's own Add Key preset) get the same placement.
  // The editor's mount markers in keyUtils remain independent.
  const baeMarkers = getBAEMountMarkers(key);
  if (baeMarkers && baeMarkers.length > 0) {
    const rects = [
      { x: 0, y: 0, w, h },
      { x: key.x2 ?? 0, y: key.y2 ?? 0, w: key.width2 ?? w, h: key.height2 ?? h },
    ];
    const top = Math.min(...rects.map((rect) => rect.y));
    const right = Math.max(...rects.map((rect) => rect.x + rect.w));
    return {
      localSwitchX: right - 1.5 / 2,
      localSwitchY: top + 1,
      stabSizeU: 2,
      stabVertical: true,
    };
  }

  // Mini-ISO (0.75u x 2u with x2 = -0.25): single switch, no stabilizers
  const isMiniISO =
    Math.abs(w - 0.75) < 0.01 &&
    Math.abs(h - 2) < 0.01 &&
    key.x2 !== undefined &&
    Math.abs(key.x2 + 0.25) < 0.01;
  if (isMiniISO) {
    return {
      localSwitchX: w / 2,
      localSwitchY: h / 2,
      stabSizeU: null,
      stabVertical: false,
    };
  }

  // ISO Enter: vertical 2u stabilizer on the primary vertical rect
  const isISOEnter =
    (key.x2 !== undefined && key.x2 < 0 && key.height2 !== undefined && key.height2 < h) ||
    (key.y2 !== undefined && key.y2 < 0);
  if (isISOEnter) {
    return {
      localSwitchX: w / 2,
      localSwitchY: h / 2,
      stabSizeU: Math.max(h, 2),
      stabVertical: true,
    };
  }

  // Reuse getKeyMountMarkers to confirm whether stabilizers apply
  const markers = getKeyMountMarkers(key);
  const hasStab = markers.some((m) => m.kind === 'stabilizer');
  if (!hasStab) {
    return {
      localSwitchX: w / 2,
      localSwitchY: h / 2,
      stabSizeU: null,
      stabVertical: false,
    };
  }

  const isVertical = h >= 2 && w < 2;
  return {
    localSwitchX: w / 2,
    localSwitchY: h / 2,
    stabSizeU: isVertical ? h : w,
    stabVertical: isVertical,
  };
}

/**
 * Compute switch cutout center in mm in KLC layout coordinates (+X right, +Y down),
 * applying rotation around (rotation_x, rotation_y) scaled to mm before rotation
 * so non-square spacing still rotates cleanly.
 */
function computeSwitchCenterMm(
  key: Key,
  localSwitchX: number,
  localSwitchY: number,
  spacingX: number,
  spacingY: number,
): { x: number; y: number } {
  const rawX = (key.x + localSwitchX) * spacingX;
  const rawY = (key.y + localSwitchY) * spacingY;
  const angleDeg = key.rotation_angle ?? 0;

  if (!angleDeg) {
    return { x: rawX, y: rawY };
  }

  const hasCustomOrigin = key.rotation_x !== undefined && key.rotation_y !== undefined;
  const rx = hasCustomOrigin ? key.rotation_x! * spacingX : rawX;
  const ry = hasCustomOrigin ? key.rotation_y! * spacingY : rawY;

  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = rawX - rx;
  const dy = rawY - ry;

  return {
    x: rx + dx * cos - dy * sin,
    y: ry + dx * sin + dy * cos,
  };
}

function mergeCutoutModels(
  makerjs: typeof MakerJs,
  models: MakerJs.IModel[],
): MakerJs.IModel {
  if (models.length === 0) return { models: {} };
  if (models.length === 1) return models[0];
  let merged = models[0];
  for (let i = 1; i < models.length; i++) {
    merged = makerjs.model.combineUnion(merged, models[i]);
  }
  return merged;
}

function padSvgViewBox(svg: string, paddingMm: number): string {
  return svg.replace(
    /viewBox="([-d.]+)s+([-d.]+)s+([-d.]+)s+([-d.]+)"/,
    (_match, xStr, yStr, wStr, hStr) => {
      const x = parseFloat(xStr) - paddingMm;
      const y = parseFloat(yStr) - paddingMm;
      const w = parseFloat(wStr) + paddingMm * 2;
      const h = parseFloat(hStr) + paddingMm * 2;
      return `viewBox="${roundMm(x)} ${roundMm(y)} ${roundMm(w)} ${roundMm(h)}"`;
    },
  );
}

/**
 * Build plate geometry, preview SVG, CAD SVG (mm), and DXF (mm) from KLC keys.
 */
export async function buildPlate(
  keys: Key[],
  settings: PlateSettings,
  makerJsOverride?: typeof MakerJs,
): Promise<PlateBuildResult> {
  const makerjs = makerJsOverride ?? (await getMakerJs());
  const spacingX = clampPositive(settings.horizontalSpacing, 19.05, 5, 50);
  const spacingY = clampPositive(settings.verticalSpacing, 19.05, 5, 50);
  const kerf = Number.isFinite(settings.kerf) ? Math.max(-2, Math.min(2, settings.kerf)) : 0;
  const filletRadius = Number.isFinite(settings.filletRadius) ? Math.max(0, settings.filletRadius) : 0;
  const stabFilletRadius = Number.isFinite(settings.stabilizerFilletRadius)
    ? Math.max(0, settings.stabilizerFilletRadius)
    : 0;

  const warnings: string[] = [];
  const activeKeys: Key[] = [];
  let skippedCount = 0;

  for (const key of keys) {
    if (key.decal || key.ghost) {
      skippedCount++;
      continue;
    }
    activeKeys.push(key);
  }

  if (activeKeys.length === 0) {
    return {
      svgPreview: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"></svg>',
      svgDownload: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"></svg>',
      dxfContent: '',
      stats: {
        keyCount: 0,
        skippedCount,
        stabilizerCount: 0,
        widthMm: 0,
        heightMm: 0,
        minXMm: 0,
        minYMm: 0,
        maxXMm: 0,
        maxYMm: 0,
      },
      cutouts: [],
      warnings: skippedCount > 0 ? ['All keys in this layout are decal or ghost keys.'] : ['Layout has no keys.'],
    };
  }

  const switchBase = getSwitchBaseDimensions(
    settings.switchCutoutType,
    settings.customSwitchWidth,
    settings.customSwitchHeight,
  );

  const keyModels: MakerJs.IModel[] = [];
  const cutouts: CutoutSummary[] = [];
  let stabilizerCount = 0;

  for (let i = 0; i < activeKeys.length; i++) {
    const key = activeKeys[i];
    const mount = resolveKeyMountGeometry(key);
    const centerMm = computeSwitchCenterMm(
      key,
      mount.localSwitchX,
      mount.localSwitchY,
      spacingX,
      spacingY,
    );

    const switchModel = createSwitchCutoutModel(
      makerjs,
      settings.switchCutoutType,
      filletRadius,
      kerf,
      settings.customSwitchWidth,
      settings.customSwitchHeight,
    );

    const stabResult =
      mount.stabSizeU !== null
        ? createStabilizerModel(
            makerjs,
            settings.stabilizerType,
            mount.stabSizeU,
            mount.stabVertical,
            stabFilletRadius,
            kerf,
            settings.customStabWidth,
            settings.customStabHeight,
            settings.customStabOffsetY,
          )
        : null;

    let combinedKeyModel: MakerJs.IModel;
    if (stabResult) {
      stabilizerCount++;
      combinedKeyModel = settings.mergeOverlaps
        ? makerjs.model.combineUnion(switchModel, stabResult.model)
        : {
            models: {
              switch: switchModel,
              stabilizer: stabResult.model,
            },
          };
    } else {
      combinedKeyModel = switchModel;
    }

    // KLE uses clockwise positive rotation (+Y down); maker.js uses CCW positive (+Y up).
    const makerAngle = -(key.rotation_angle ?? 0);
    if (makerAngle !== 0) {
      makerjs.model.rotate(combinedKeyModel, makerAngle, [0, 0]);
    }

    // Place in maker.js coordinate space (+X right, +Y up -> negate Y).
    makerjs.model.moveRelative(combinedKeyModel, [centerMm.x, -centerMm.y]);
    keyModels.push(combinedKeyModel);

    cutouts.push({
      keyId: key.id,
      centerXMm: roundMm(centerMm.x),
      centerYMm: roundMm(centerMm.y),
      rotationDeg: roundMm(key.rotation_angle ?? 0),
      switchWidthMm: roundMm(Math.max(MIN_FEATURE_MM, switchBase.width - kerf)),
      switchHeightMm: roundMm(Math.max(MIN_FEATURE_MM, switchBase.height - kerf)),
      hasStabilizer: stabResult !== null,
      stabilizerVertical: mount.stabVertical,
      stabilizerSpacingMm: stabResult ? stabResult.spacingMm : null,
    });
  }

  let plateModel: MakerJs.IModel;
  if (settings.mergeOverlaps && keyModels.length > 1) {
    try {
      plateModel = mergeCutoutModels(makerjs, keyModels);
    } catch {
      warnings.push('Overlap merging encountered an edge case; exported unmerged cutouts instead.');
      plateModel = {
        models: Object.fromEntries(keyModels.map((m, idx) => [`key_${idx}`, m])),
      };
    }
  } else {
    plateModel = {
      models: Object.fromEntries(keyModels.map((m, idx) => [`key_${idx}`, m])),
    };
  }

  plateModel.units = makerjs.unitType.Millimeter;

  // Normalize origin so bottom-left of bounding box is at (0, 0) in CAD output
  const rawExtents = makerjs.measure.modelExtents(plateModel);
  if (rawExtents) {
    makerjs.model.moveRelative(plateModel, [-rawExtents.low[0], -rawExtents.low[1]]);
  }

  const extents = makerjs.measure.modelExtents(plateModel);
  const minXMm = extents ? roundMm(extents.low[0]) : 0;
  const minYMm = extents ? roundMm(extents.low[1]) : 0;
  const maxXMm = extents ? roundMm(extents.high[0]) : 0;
  const maxYMm = extents ? roundMm(extents.high[1]) : 0;
  const widthMm = roundMm(maxXMm - minXMm);
  const heightMm = roundMm(maxYMm - minYMm);

  const svgPreviewRaw = makerjs.exporter.toSVG(plateModel, {
    units: makerjs.unitType.Millimeter,
    stroke: 'currentColor',
    strokeWidth: '0.45mm',
    fill: 'none',
    useSvgPathOnly: true,
    svgAttrs: { width: '100%', height: '100%' },
  });
  const svgPreview = padSvgViewBox(svgPreviewRaw, 2);

  const svgDownload = makerjs.exporter.toSVG(plateModel, {
    units: makerjs.unitType.Millimeter,
    stroke: '#000000',
    strokeWidth: '0.25mm',
    fill: 'none',
    useSvgPathOnly: true,
  });

  const dxfContent = makerjs.exporter.toDXF(plateModel, {
    units: makerjs.unitType.Millimeter,
    usePOLYLINE: true,
  });

  return {
    svgPreview,
    svgDownload,
    dxfContent,
    stats: {
      keyCount: activeKeys.length,
      skippedCount,
      stabilizerCount,
      widthMm,
      heightMm,
      minXMm,
      minYMm,
      maxXMm,
      maxYMm,
    },
    cutouts,
    warnings,
  };
}
