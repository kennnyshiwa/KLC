import type { TourId } from './tourStorage';

export type TourPlacement = 'top' | 'bottom' | 'center';

export interface TourStep {
  target?: string;
  title: string;
  body: string;
  placement?: TourPlacement;
  /** Ensure at least one key is selected (non-destructively, restored on exit). */
  needsSelectedKey?: boolean;
  /** Ensure the Properties panel is expanded for this step. */
  needsPropertiesOpen?: boolean;
}

export const TOUR_STEPS: Record<TourId, TourStep[]> = {
  main: [
    {
      placement: 'center',
      title: 'Welcome to KLC',
      body: 'Design custom mechanical keyboard layouts, edit legends and shapes, and export ready-to-cut switch plates. Take a quick 1-minute tour or skip anytime.',
    },
    {
      target: '[data-tour="presets-menu"]',
      title: 'Start from a preset or import',
      body: 'Load a standard 60%, TKL, 104, ISO, or split layout from Presets — or use File to import existing KLE, Vial, or KLC files and photos.',
    },
    {
      target: '[data-tour="canvas"]',
      title: 'Select and arrange keys',
      body: 'Click any key to select it, Shift/Ctrl-click or drag a box to select multiple keys, and drag or use Arrow keys to move and resize.',
    },
    {
      target: '[data-tour="add-key"]',
      title: 'Add keys, special shapes & encoders',
      body: 'Open Add Key to drop in standard sizes, ISO Enter, Big Ass Enter, stepped Caps Lock, LEDs, rotary encoders, and row labels.',
    },
    {
      target: '[data-tour="properties-legends"]',
      title: 'Edit legends, icons & fonts',
      body: 'Fill any of the 9 legend positions on a key, pick special characters or Trashcons icons, and adjust per-legend size, font, color, and rotation.',
      needsSelectedKey: true,
      needsPropertiesOpen: true,
    },
    {
      target: '[data-tour="properties-size"]',
      title: 'Size, special shapes & rotation',
      body: 'Resize keys in 0.25u increments, expand Advanced (Special Keys) for L-shaped secondary rectangles, or rotate keys around any pivot point.',
      needsSelectedKey: true,
      needsPropertiesOpen: true,
    },
    {
      target: '[data-tour="properties-appearance"]',
      title: 'Colors, profiles, ghost & decal',
      body: 'Pick GMK or Signature Plastics colors, choose a keycap profile, set homing nubs, or mark keys as Ghost (unpopulated) or Decal (non-switch).',
      needsSelectedKey: true,
      needsPropertiesOpen: true,
    },
    {
      target: '[data-tour="export-menu"]',
      title: 'Export, plates & photo import',
      body: 'Export PNG or SVG renders, generate 1:1 millimetre switch plates (SVG/DXF), or try File → Import from Photo to turn a keyboard photo into a layout.',
    },
    {
      target: '[data-tour="help-menu"]',
      title: 'You’re all set',
      body: 'Press ? anytime for keyboard shortcuts, or open Help to replay this tour or reset tips.',
    },
  ],
  'special-keys': [
    {
      target: '[data-tour="add-key"]',
      title: 'Special key templates',
      body: 'Open Add Key to insert ISO Enter, Big Ass Enter, Stepped Caps, LEDs, and 19mm/35mm rotary encoders.',
    },
    {
      target: '[data-tour="properties-size"]',
      title: 'Custom secondary rectangles',
      body: 'Select a key and open Size → Advanced (Special Keys) to tweak X2, Y2, Width2, and Height2 for any L-shaped or stepped cap.',
      needsSelectedKey: true,
      needsPropertiesOpen: true,
    },
    {
      target: '[data-tour="properties-rotation"]',
      title: 'Rotate clusters cleanly',
      body: 'Set a rotation angle and choose Key Center, Selection Center, or Set Rotation Point Visually for split and ergonomic boards.',
      needsSelectedKey: true,
      needsPropertiesOpen: true,
    },
  ],
  legends: [
    {
      target: '[data-tour="properties-legends"]',
      title: '9-position legend grid',
      body: 'Click any slot (TL through BR) to type a legend. Focusing a slot reveals the searchable icon picker and per-legend size input.',
      needsSelectedKey: true,
      needsPropertiesOpen: true,
    },
    {
      target: '[data-tour="properties-appearance"]',
      title: 'Front legends & homing nubs',
      body: 'Add Left, Center, and Right front legends or set a Scoop/Bar homing nub.',
      needsSelectedKey: true,
      needsPropertiesOpen: true,
    },
  ],
  plate: [
    {
      target: '[data-tour="export-menu"]',
      title: 'Open Plate Generator',
      body: 'Open Export → Generate Plate (SVG / DXF) or File → Generate Plate to build a 1:1 mm plate directly from your current layout.',
    },
    {
      target: '[data-tour="canvas"]',
      title: 'Decals and ghost keys are skipped',
      body: 'Switch and stabilizer cutouts are placed automatically for ANSI, ISO, Big Ass Enter, and rotated keys while skipping decal and ghost keys.',
    },
  ],
};
