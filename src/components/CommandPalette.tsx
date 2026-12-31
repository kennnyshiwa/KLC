import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import { ALL_KEY_TEMPLATES, templateToShapeChanges } from '../constants/keyTemplates';
import { presetLayouts } from '../constants/presetLayouts';
import { parseKLE } from '../utils/kleParser';
import { addTemplateToStore } from './AddKeyMenu';
import { dispatchEditorAction, resetAllHints, startTour } from './tour/tourStorage';
import KeyTemplatePreview from './KeyTemplatePreview';
import type { KeyTemplate } from '../constants/keyTemplates';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProperties?: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Actions' | 'Properties' | 'Add Key' | 'Change Shape' | 'Presets' | 'Tours';
  label: string;
  subtitle?: string;
  keywords: string;
  template?: KeyTemplate;
  run: () => void;
}

const PROPERTY_TARGETS: Array<{
  id: string;
  label: string;
  subtitle: string;
  keywords: string;
  section: string;
  selector: string;
  needsKey?: boolean;
}> = [
  { id: 'prop-legends', label: 'Edit Legends (9 positions)', subtitle: 'Properties → Legends', keywords: 'legend text label tl tc tr ml mc mr bl bc br icon character', section: 'legends', selector: '.legends-grid input', needsKey: true },
  { id: 'prop-front', label: 'Front Legends (Side-Printed)', subtitle: 'Properties → Legends', keywords: 'front side print sublegend left center right', section: 'legends', selector: '[placeholder="Left"]', needsKey: true },
  { id: 'prop-font', label: 'Legend Font & Style', subtitle: 'Properties → Legends', keywords: 'font arial trashcons gorton size color rotation', section: 'legends', selector: '[data-tour="properties-legends"] select', needsKey: true },
  { id: 'prop-width', label: 'Key Width & Height', subtitle: 'Properties → Size & Shape', keywords: 'width height resize units 1u 2u spacebar', section: 'size', selector: '[data-tour="properties-size"] input[type="number"]', needsKey: true },
  { id: 'prop-shape', label: 'Change Key Shape (ISO, BAE, Stepped…)', subtitle: 'Properties → Size & Shape', keywords: 'change shape convert iso enter bae stepped caps encoder', section: 'size', selector: '[data-testid="change-shape-select"]', needsKey: true },
  { id: 'prop-special-rect', label: 'Secondary Rectangle (X2 / Y2 / W2 / H2)', subtitle: 'Properties → Size & Shape → Advanced', keywords: 'x2 y2 width2 height2 special key l-shape custom iso bae', section: 'sizeAdvanced', selector: '[data-tour="properties-size"]', needsKey: true },
  { id: 'prop-position', label: 'Key Position (X / Y)', subtitle: 'Properties → Position', keywords: 'position x y move coordinates', section: 'position', selector: '.properties-panel input[type="number"]', needsKey: true },
  { id: 'prop-rotation', label: 'Key Rotation & Pivot Center', subtitle: 'Properties → Rotation', keywords: 'rotate rotation angle degrees pivot center split ergo', section: 'rotation', selector: '[data-tour="properties-rotation"] input[type="number"]', needsKey: true },
  { id: 'prop-color', label: 'Keycap Color & Diagonal Split', subtitle: 'Properties → Appearance', keywords: 'color keycap gmk abs pbt diagonal split hex', section: 'appearance', selector: '[data-tour="properties-appearance"]', needsKey: true },
  { id: 'prop-profile', label: 'Keycap Profile / KRK Row', subtitle: 'Properties → Appearance', keywords: 'profile dcs dsa sa oem xda ma chicklet flat krk row', section: 'appearance', selector: '[data-tour="properties-appearance"] select', needsKey: true },
  { id: 'prop-keytype', label: 'Key Type (Stepped, Homing Nub, Ghost, Decal)', subtitle: 'Properties → Key Type', keywords: 'stepped center homing nub scoop bar ghost decal plate skip', section: 'keyType', selector: '[data-tour="properties-key-type"]', needsKey: true },
  { id: 'prop-layout-name', label: 'Keyboard Name, Author & Notes', subtitle: 'Properties → Layout Info', keywords: 'layout info keyboard name author notes metadata title', section: 'keyboard', selector: '[placeholder="Keyboard name"]', needsKey: false },
];

const QUICK_SHAPES = ['1u', '2u', '6.25u Space', 'ISO Enter', 'Big Ass Enter', 'Stepped Caps', '19mm Encoder'];

const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose, onOpenProperties }) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const store = useKeyboardStore.getState();

    const actions: PaletteItem[] = [
      { id: 'act-plate', group: 'Actions', label: 'Generate Switch Plate (SVG / DXF)', subtitle: 'Tools', keywords: 'plate cutout svg dxf kerf fillet stabilizer mx alps choc laser cnc', run: () => dispatchEditorAction('open-plate') },
      { id: 'act-photo', group: 'Actions', label: 'Import Layout from Photo (Experimental)', subtitle: 'Tools', keywords: 'photo image camera scan opencv detect keyboard', run: () => dispatchEditorAction('open-photo-import') },
      { id: 'act-raw', group: 'Actions', label: 'Open Raw Data Editor (KLE JSON)', subtitle: 'View / Tools', keywords: 'raw data json kle paste import code', run: () => dispatchEditorAction('open-raw-data') },
      { id: 'act-mirror', group: 'Actions', label: 'Mirror Selected Keys', subtitle: 'Edit / Tools', keywords: 'mirror flip horizontal vertical split ergo duplicate', run: () => dispatchEditorAction('open-mirror') },
      { id: 'act-bottom', group: 'Actions', label: 'Bottom Row Split Variants', subtitle: 'Tools', keywords: 'bottom row spacebar split tsangan ansi iso', run: () => dispatchEditorAction('open-bottom-row') },
      { id: 'act-export-png', group: 'Actions', label: 'Export Layout as PNG', subtitle: 'File → Export', keywords: 'export png image screenshot render', run: () => dispatchEditorAction('export-png') },
      { id: 'act-export-svg', group: 'Actions', label: 'Export Layout as SVG', subtitle: 'File → Export', keywords: 'export svg vector render', run: () => dispatchEditorAction('export-svg') },
      { id: 'act-zoom-in', group: 'Actions', label: 'Zoom In', subtitle: 'View (+)', keywords: 'zoom in bigger larger magnify', run: () => dispatchEditorAction('zoom-in') },
      { id: 'act-zoom-out', group: 'Actions', label: 'Zoom Out', subtitle: 'View (-)', keywords: 'zoom out smaller shrink', run: () => dispatchEditorAction('zoom-out') },
      { id: 'act-zoom-fit', group: 'Actions', label: 'Fit Layout to Window', subtitle: 'View (0)', keywords: 'zoom fit reset window screen center', run: () => dispatchEditorAction('zoom-fit') },
      { id: 'act-snap', group: 'Actions', label: 'Toggle Snap to Grid', subtitle: 'View', keywords: 'snap grid align 0.25u', run: () => dispatchEditorAction('toggle-snap') },
      { id: 'act-stabs', group: 'Actions', label: 'Toggle Stabilizer Positions', subtitle: 'View', keywords: 'stabs stabilizers overlay mx 2u spacebar', run: () => dispatchEditorAction('toggle-stabs') },
      { id: 'act-krk', group: 'Actions', label: 'Toggle KRK Row Position Mode', subtitle: 'Modes', keywords: 'krk row position k1 k2 export', run: () => dispatchEditorAction('toggle-krk') },
      { id: 'act-rows', group: 'Actions', label: 'Auto-Label Physical Rows (R1–R5)', subtitle: 'Modes', keywords: 'rows labels r1 r2 r3 r4 r5 decals', run: () => dispatchEditorAction('toggle-rows') },
      { id: 'act-size', group: 'Actions', label: 'Toggle Key Size Labels', subtitle: 'Modes', keywords: 'size width labels 1.25 2.25 6.25', run: () => dispatchEditorAction('toggle-size') },
      { id: 'act-vial', group: 'Actions', label: 'Toggle Vial Matrix Mode', subtitle: 'Modes', keywords: 'vial qmk matrix row col firmware', run: () => dispatchEditorAction('toggle-vial') },
      { id: 'act-select-all', group: 'Actions', label: 'Select All Keys', subtitle: 'Edit', keywords: 'select all keys', run: () => useKeyboardStore.getState().selectAll() },
      { id: 'act-undo', group: 'Actions', label: 'Undo', subtitle: 'Edit', keywords: 'undo revert history', run: () => useKeyboardStore.getState().undo() },
      { id: 'act-redo', group: 'Actions', label: 'Redo', subtitle: 'Edit', keywords: 'redo history', run: () => useKeyboardStore.getState().redo() },
      { id: 'act-shortcuts', group: 'Actions', label: 'Open Keyboard Shortcuts (?)', subtitle: 'Help', keywords: 'shortcuts hotkeys keys help ?', run: () => dispatchEditorAction('open-shortcuts') },
      { id: 'act-dark', group: 'Actions', label: 'Toggle Light / Dark Theme', subtitle: 'Appearance', keywords: 'dark light mode theme night', run: () => {
        const isDark = document.documentElement.classList.toggle('dark-mode');
        localStorage.setItem('darkMode', String(isDark));
        window.dispatchEvent(new CustomEvent('darkModeToggled', { detail: { isDark } }));
      }},
      { id: 'act-reset-hints', group: 'Actions', label: 'Reset Tips & Hints', subtitle: 'Help', keywords: 'reset hints tips whats new onboarding', run: () => resetAllHints() },
    ];

    const propItems: PaletteItem[] = PROPERTY_TARGETS.map((p) => ({
      id: p.id,
      group: 'Properties',
      label: p.label,
      subtitle: p.subtitle,
      keywords: p.keywords,
      run: () => {
        const st = useKeyboardStore.getState();
        if (p.needsKey && st.selectedKeys.size === 0 && st.keyboard.keys.length > 0) {
          useKeyboardStore.setState({ selectedKeys: new Set([st.keyboard.keys[0].id]) });
        }
        onOpenProperties?.();
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('klc:focus-property', {
              detail: { section: p.section, selector: p.selector },
            })
          );
        }, 40);
      },
    }));

    const addItems: PaletteItem[] = ALL_KEY_TEMPLATES.map((t) => ({
      id: `add-${t.name}`,
      group: 'Add Key',
      label: `Add ${t.name}`,
      subtitle: t.category,
      keywords: `add insert key ${t.name} ${t.category} ${(t.keywords || []).join(' ')}`,
      template: t,
      run: () => addTemplateToStore(t, 1),
    }));

    const shapeItems: PaletteItem[] = ALL_KEY_TEMPLATES
      .filter((t) => QUICK_SHAPES.includes(t.name))
      .map((t) => ({
        id: `shape-${t.name}`,
        group: 'Change Shape',
        label: `Change Selected Key to ${t.name}`,
        subtitle: 'Converts shape, keeps legends',
        keywords: `change shape convert replace ${t.name} ${(t.keywords || []).join(' ')}`,
        template: t,
        run: () => {
          const st = useKeyboardStore.getState();
          if (st.selectedKeys.size === 0) return;
          const changes = templateToShapeChanges(t);
          st.updateKeys(Array.from(st.selectedKeys).map((id) => ({ id, changes: { ...changes } })));
          st.saveToHistory();
        },
      }));

    const presetItems: PaletteItem[] = Object.keys(presetLayouts).map((name) => ({
      id: `preset-${name}`,
      group: 'Presets',
      label: `Load Preset: ${name}`,
      subtitle: 'Replaces current layout',
      keywords: `preset layout template load ${name}`,
      run: () => {
        const preset = parseKLE(presetLayouts[name as keyof typeof presetLayouts]);
        preset.meta.name = name;
        store.setKeyboard(preset);
        store.setCurrentLayoutId(null);
        store.clearSelection();
        store.saveToHistory();
      },
    }));

    const tourItems: PaletteItem[] = [
      { id: 'tour-main', group: 'Tours', label: 'Start Guided Tour (Full)', subtitle: '1-minute walkthrough', keywords: 'tour tutorial onboarding guide help', run: () => startTour('main') },
      { id: 'tour-special', group: 'Tours', label: 'Mini-Tour: Special Keys & Encoders', subtitle: 'ISO, BAE, stepped, rotation', keywords: 'tour mini special keys iso bae encoder rotation', run: () => startTour('special-keys') },
      { id: 'tour-legends', group: 'Tours', label: 'Mini-Tour: Legends & Icons', subtitle: '9-slot grid, icons, front legends', keywords: 'tour mini legends icons fonts front', run: () => startTour('legends') },
      { id: 'tour-plate', group: 'Tours', label: 'Mini-Tour: Plate Generator', subtitle: 'SVG & DXF switch plates', keywords: 'tour mini plate generator svg dxf cutouts', run: () => startTour('plate') },
    ];

    return [...actions, ...propItems, ...addItems, ...shapeItems, ...presetItems, ...tourItems];
  }, [onOpenProperties]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Show top helpful items by default
      return items.filter(
        (i) =>
          i.group === 'Actions' ||
          i.group === 'Tours' ||
          (i.group === 'Properties' && ['prop-legends', 'prop-shape', 'prop-keytype', 'prop-rotation'].includes(i.id))
      );
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      const hay = `${item.label} ${item.subtitle || ''} ${item.group} ${item.keywords}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [items, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        const chosen = filtered[activeIndex];
        onClose();
        chosen.run();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, filtered, activeIndex, onClose]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector('.klc-palette-item.active');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="klc-palette-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      data-testid="command-palette"
    >
      <div className="klc-palette-box" onClick={(e) => e.stopPropagation()}>
        <div className="klc-palette-header">
          <Search size={16} className="klc-palette-search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="klc-palette-input"
            placeholder="Search actions, keys (BAE, knob, ISO), properties, presets…"
            aria-label="Search commands"
            data-testid="command-palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            className="klc-palette-close"
            onClick={onClose}
            aria-label="Close command palette"
          >
            <X size={16} />
          </button>
        </div>

        <div className="klc-palette-list" ref={listRef} data-testid="command-palette-list">
          {filtered.length === 0 ? (
            <div className="klc-palette-empty">No matching commands, keys, or properties.</div>
          ) : (
            filtered.slice(0, 40).map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`klc-palette-item ${idx === activeIndex ? 'active' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  onClose();
                  item.run();
                }}
              >
                <span className="klc-palette-group-pill">{item.group}</span>
                {item.template && <KeyTemplatePreview template={item.template} />}
                <span className="klc-palette-item-text">
                  <span className="klc-palette-item-label">{item.label}</span>
                  {item.subtitle && <span className="klc-palette-item-sub">{item.subtitle}</span>}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="klc-palette-footer">
          <span>↑↓ Navigate</span>
          <span>↵ Run</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default CommandPalette;
