export interface ShortcutItem {
  id: string;
  category: 'Selection' | 'Movement & Manipulation' | 'Resize' | 'Edit' | 'Help & Navigation';
  /** Use "Mod" as a placeholder for Cmd (macOS) or Ctrl (Windows/Linux). */
  keys: string;
  description: string;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function formatShortcutKeys(keys: string, isMac = isMacPlatform()): string {
  const mod = isMac ? 'Cmd' : 'Ctrl';
  const alt = isMac ? 'Option' : 'Alt';
  return keys.replace(/\bMod\b/g, mod).replace(/\bAlt\b/g, alt);
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export const SHORTCUT_DEFINITIONS: ShortcutItem[] = [
  // Selection
  { id: 'select-click', category: 'Selection', keys: 'Click', description: 'Select key' },
  { id: 'select-toggle', category: 'Selection', keys: 'Mod + Click', description: 'Add/remove key from selection' },
  { id: 'select-range', category: 'Selection', keys: 'Shift + Click', description: 'Select range of keys' },
  { id: 'select-box', category: 'Selection', keys: 'Drag', description: 'Box select multiple keys' },
  { id: 'select-box-add', category: 'Selection', keys: 'Mod + Drag', description: 'Box select and add to selection' },
  { id: 'select-all', category: 'Selection', keys: 'Mod + A', description: 'Select all keys' },
  { id: 'select-clear', category: 'Selection', keys: 'Escape', description: 'Clear selection / close dialog' },

  // Movement & Manipulation
  { id: 'move-quarter', category: 'Movement & Manipulation', keys: 'Arrow Keys', description: 'Move selected keys (0.25u)' },
  { id: 'move-full', category: 'Movement & Manipulation', keys: 'Shift + Arrow Keys', description: 'Move selected keys (1u)' },
  { id: 'move-fine', category: 'Movement & Manipulation', keys: 'Alt + Arrow Keys', description: 'Move selected keys (0.125u fine)' },
  { id: 'move-drag', category: 'Movement & Manipulation', keys: 'Drag Selected Keys', description: 'Move keys with mouse' },
  { id: 'move-dup-drag', category: 'Movement & Manipulation', keys: 'Alt + Drag', description: 'Duplicate and drag keys' },

  // Resize
  { id: 'resize-quarter', category: 'Resize', keys: 'Mod + Arrow Keys', description: 'Resize selected keys (0.25u)' },
  { id: 'resize-half', category: 'Resize', keys: 'Mod + Shift + Arrow Keys', description: 'Resize selected keys (0.5u)' },
  { id: 'resize-height', category: 'Resize', keys: 'Mod + ↑/↓', description: 'Increase/decrease height' },
  { id: 'resize-width', category: 'Resize', keys: 'Mod + ←/→', description: 'Decrease/increase width' },

  // Edit
  { id: 'edit-copy', category: 'Edit', keys: 'Mod + C', description: 'Copy selected keys' },
  { id: 'edit-paste', category: 'Edit', keys: 'Mod + V', description: 'Paste keys' },
  { id: 'edit-dup', category: 'Edit', keys: 'Mod + D', description: 'Duplicate selected keys below' },
  { id: 'edit-delete', category: 'Edit', keys: 'Delete / Backspace', description: 'Delete selected keys' },
  { id: 'edit-undo', category: 'Edit', keys: 'Mod + Z', description: 'Undo' },
  { id: 'edit-redo', category: 'Edit', keys: 'Mod + Y', description: 'Redo' },
  { id: 'edit-redo-alt', category: 'Edit', keys: 'Mod + Shift + Z', description: 'Redo (alternative)' },

  // Help & Navigation
  { id: 'nav-palette', category: 'Help & Navigation', keys: 'Mod + K', description: 'Open command palette' },
  { id: 'help-shortcuts', category: 'Help & Navigation', keys: '?', description: 'Open keyboard shortcuts' },
  { id: 'view-zoom-in', category: 'Help & Navigation', keys: '+ / =', description: 'Zoom in' },
  { id: 'view-zoom-out', category: 'Help & Navigation', keys: '-', description: 'Zoom out' },
  { id: 'view-zoom-fit', category: 'Help & Navigation', keys: '0', description: 'Fit layout to window' },
];

export function getGroupedShortcuts(isMac = isMacPlatform()) {
  const order: ShortcutItem['category'][] = [
    'Selection',
    'Movement & Manipulation',
    'Resize',
    'Edit',
    'Help & Navigation',
  ];
  return order.map((category) => ({
    category,
    items: SHORTCUT_DEFINITIONS.filter((s) => s.category === category).map((s) => ({
      ...s,
      formattedKeys: formatShortcutKeys(s.keys, isMac),
    })),
  }));
}
