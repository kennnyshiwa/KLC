import type { Key, KeyProfile } from '../types';

export interface KeyTemplate {
  name: string;
  width: number;
  height: number;
  width2?: number;
  height2?: number;
  x2?: number;
  y2?: number;
  stepped?: boolean;
  steppedCenter?: boolean;
  isLabel?: boolean;
  label?: string;
  isLED?: boolean;
  isEncoder?: boolean;
  keywords?: string[];
}

export const KEY_TEMPLATES: Record<string, KeyTemplate[]> = {
  'Common Sizes': [
    { name: '1u', width: 1, height: 1, keywords: ['alpha', 'standard', 'single'] },
    { name: '1.25u', width: 1.25, height: 1, keywords: ['mod', 'ctrl', 'alt', 'win', 'cmd'] },
    { name: '1.5u', width: 1.5, height: 1, keywords: ['tab', 'backslash', 'mod'] },
    { name: '1.75u', width: 1.75, height: 1, keywords: ['caps', 'capslock', 'shift'] },
    { name: '2u', width: 2, height: 1, keywords: ['backspace', 'space', 'shift'] },
    { name: '2.25u', width: 2.25, height: 1, keywords: ['enter', 'return', 'lshift', 'shift'] },
    { name: '2.75u', width: 2.75, height: 1, keywords: ['rshift', 'shift', 'space'] },
    { name: '3u', width: 3, height: 1, keywords: ['space', 'spacebar', 'split'] },
    { name: '5u Space', width: 5, height: 1, keywords: ['spacebar'] },
    { name: '6.25u Space', width: 6.25, height: 1, keywords: ['spacebar', 'ansi', 'standard'] },
    { name: '7u Space', width: 7, height: 1, keywords: ['spacebar', 'tsangan', 'wkl', 'hhkb'] },
    { name: '8u Space', width: 8, height: 1, keywords: ['spacebar', 'vintage'] },
    { name: '10u Space', width: 10, height: 1, keywords: ['spacebar', 'vintage'] },
    { name: '15u Space', width: 15, height: 1, keywords: ['spacebar'] },
  ],
  'Vertical Keys': [
    { name: '2u Vertical', width: 1, height: 2, keywords: ['tall', 'numpad', 'ergo', 'thumb'] },
    { name: 'Numpad +', width: 1, height: 2, keywords: ['plus', 'numpad', 'vertical'] },
    { name: 'Numpad Enter', width: 1, height: 2, keywords: ['return', 'numpad', 'vertical'] },
  ],
  'Special Keys': [
    { name: 'ISO Enter', width: 1.25, height: 2, x2: -0.25, y2: 0, width2: 1.5, height2: 1, keywords: ['iso', 'return', 'l-shape', 'euro'] },
    { name: 'Stepped ISO', width: 1.25, height: 2, x2: -0.25, y2: 0, width2: 1.5, height2: 1, stepped: true, keywords: ['iso', 'stepped', 'return'] },
    { name: 'MiniISO', width: 0.75, height: 2, x2: -0.25, y2: 0, width2: 1, height2: 1, keywords: ['iso', 'mini', '40%'] },
    { name: 'mISO', width: 1, height: 2, x2: -0.25, y2: 0, width2: 1.25, height2: 1, keywords: ['iso', 'mini'] },
    { name: 'Big Ass Enter', width: 2.25, height: 1, x2: 0.75, y2: -1, width2: 1.5, height2: 2, keywords: ['bae', 'big', 'return', 'vintage', 'l-shape'] },
    { name: 'Medium Ass Enter', width: 1.75, height: 1, x2: 0.75, y2: -1, width2: 1, height2: 2, keywords: ['mae', 'bae', 'return'] },
    { name: 'Little Ass Enter', width: 1.5, height: 1, x2: 0.75, y2: -1, width2: 0.75, height2: 2, keywords: ['lae', 'bae', 'return'] },
    { name: 'Stepped LAE', width: 1.5, height: 1, x2: 0.75, y2: -1, width2: 0.75, height2: 2, stepped: true, keywords: ['lae', 'stepped', 'return'] },
    { name: 'Stepped Caps', width: 1.75, height: 1, stepped: true, keywords: ['capslock', 'stepped', 'caps lock'] },
    { name: 'Center Stepped Caps', width: 1.75, height: 1, steppedCenter: true, keywords: ['capslock', 'stepped', 'center', 'caps lock'] },
    { name: 'Stepped Shift', width: 2.25, height: 1, stepped: true, keywords: ['shift', 'stepped'] },
    { name: '1.25 TabLock R2', width: 1.25, height: 2, x2: 0, y2: 1, width2: 1.5, height2: 1, keywords: ['tab', 'lock'] },
    { name: '1.5 TabLock R2', width: 1.5, height: 2, x2: 0, y2: 1, width2: 1.75, height2: 1, keywords: ['tab', 'lock'] },
  ],
  'Indicators': [
    { name: '3mm LED', width: 0.25, height: 0.25, isLED: true, keywords: ['led', 'light', 'indicator', 'caps'] },
    { name: '5mm LED', width: 0.35, height: 0.35, isLED: true, keywords: ['led', 'light', 'indicator'] },
  ],
  'Encoders': [
    { name: '19mm Encoder', width: 1, height: 1, isEncoder: true, keywords: ['knob', 'rotary', 'dial', 'volume', 'ec11'] },
    { name: '35mm Encoder', width: 1.75, height: 1.75, isEncoder: true, keywords: ['knob', 'rotary', 'dial', 'large'] },
  ],
  'Row Labels': [
    { name: 'R1 Label', width: 1, height: 1, isLabel: true, label: 'R1', keywords: ['row', 'decal', 'sculpt'] },
    { name: 'R2 Label', width: 1, height: 1, isLabel: true, label: 'R2', keywords: ['row', 'decal', 'sculpt'] },
    { name: 'R3 Label', width: 1, height: 1, isLabel: true, label: 'R3', keywords: ['row', 'decal', 'sculpt'] },
    { name: 'R4 Label', width: 1, height: 1, isLabel: true, label: 'R4', keywords: ['row', 'decal', 'sculpt'] },
    { name: 'R5 Label', width: 1, height: 1, isLabel: true, label: 'R5', keywords: ['row', 'decal', 'sculpt'] },
    { name: 'SP Label', width: 1, height: 1, isLabel: true, label: 'SP', keywords: ['row', 'decal', 'spacebar'] },
  ],
};

export const ALL_KEY_TEMPLATES: Array<KeyTemplate & { category: string }> = Object.entries(
  KEY_TEMPLATES
).flatMap(([category, templates]) =>
  templates.map((t) => ({ ...t, category }))
);

export function findKeyTemplate(name: string): KeyTemplate | undefined {
  return ALL_KEY_TEMPLATES.find((t) => t.name === name);
}

export function matchesTemplateQuery(template: KeyTemplate, category: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (template.name.toLowerCase().includes(q)) return true;
  if (category.toLowerCase().includes(q)) return true;
  if (template.keywords?.some((kw) => kw.toLowerCase().includes(q))) return true;
  return false;
}

/** Build Partial<Key> geometry changes to convert an existing key into a template's shape. */
export function templateToShapeChanges(template: KeyTemplate): Partial<Key> {
  const changes: Partial<Key> = {
    width: template.width,
    height: template.height,
    x2: template.x2,
    y2: template.y2,
    width2: template.width2,
    height2: template.height2,
    stepped: Boolean(template.stepped),
    steppedCenter: Boolean(template.steppedCenter),
  };

  if (template.isLED) {
    changes.profile = 'LED' as KeyProfile;
  } else if (template.isEncoder) {
    changes.profile = 'ENCODER' as KeyProfile;
  } else if (template.isLabel) {
    changes.decal = true;
    changes.ghost = true;
    changes.color = 'transparent';
    changes.labels = [template.label || ''];
  }

  return changes;
}
