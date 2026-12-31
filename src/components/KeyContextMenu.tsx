import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import { duplicateKey } from '../utils/keyUtils';
import { findKeyTemplate, templateToShapeChanges } from '../constants/keyTemplates';
import { dispatchEditorAction } from './tour/tourStorage';

interface KeyContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
}

const CONTEXT_SHAPES = ['1u', '2u', '6.25u Space', 'ISO Enter', 'Stepped Caps', 'Big Ass Enter'];

const KeyContextMenu: React.FC<KeyContextMenuProps> = ({ x, y, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboardStore((s) => s.keyboard);
  const selectedKeys = useKeyboardStore((s) => s.selectedKeys);
  const copyKeys = useKeyboardStore((s) => s.copyKeys);
  const pasteKeys = useKeyboardStore((s) => s.pasteKeys);
  const deleteKeys = useKeyboardStore((s) => s.deleteKeys);
  const addKey = useKeyboardStore((s) => s.addKey);
  const updateKeys = useKeyboardStore((s) => s.updateKeys);
  const saveToHistory = useKeyboardStore((s) => s.saveToHistory);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  const selectedList = Array.from(selectedKeys)
    .map((id) => keyboard.keys.find((k) => k.id === id))
    .filter((k): k is NonNullable<typeof k> => Boolean(k));

  const first = selectedList[0];

  const handleDuplicate = () => {
    if (selectedList.length === 0) return;
    const bottomKey = keyboard.keys.reduce((p, c) =>
      p.y + p.height > c.y + c.height ? p : c
    );
    const topSel = selectedList.reduce((p, c) => (p.y < c.y ? p : c));
    const yOffset = bottomKey.y + bottomKey.height - topSel.y;
    selectedList.forEach((k) => addKey(duplicateKey(k, { x: 0, y: yOffset })));
    saveToHistory();
    onClose();
  };

  const handleRotate = (delta: number | null) => {
    if (selectedList.length === 0) return;
    updateKeys(
      selectedList.map((k) => ({
        id: k.id,
        changes:
          delta === null
            ? { rotation_angle: 0, rotation_x: undefined, rotation_y: undefined }
            : {
                rotation_angle: (k.rotation_angle || 0) + delta,
                rotation_x: k.rotation_x ?? k.x + k.width / 2,
                rotation_y: k.rotation_y ?? k.y + k.height / 2,
              },
      }))
    );
    saveToHistory();
    onClose();
  };

  const handleShape = (name: string) => {
    const t = findKeyTemplate(name);
    if (!t || selectedList.length === 0) return;
    const changes = templateToShapeChanges(t);
    updateKeys(selectedList.map((k) => ({ id: k.id, changes: { ...changes } })));
    saveToHistory();
    onClose();
  };

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const left = Math.max(8, Math.min(x, vw - 230));
  const top = Math.max(8, Math.min(y, vh - 340));

  return createPortal(
    <div
      ref={menuRef}
      className="klc-context-menu"
      style={{ left, top }}
      role="menu"
      aria-label="Key actions"
      data-testid="key-context-menu"
    >
      <div className="klc-context-header">
        {selectedList.length} key{selectedList.length === 1 ? '' : 's'} selected
      </div>
      <button
        type="button"
        className="klc-context-item"
        onClick={() => {
          onClose();
          dispatchEditorAction('open-properties-mobile');
          window.setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('klc:focus-property', {
                detail: { section: 'legends', selector: '.legends-grid input' },
              })
            );
          }, 40);
        }}
      >
        Edit Legends
      </button>
      <button type="button" className="klc-context-item" onClick={handleDuplicate}>
        Duplicate
      </button>
      <button
        type="button"
        className="klc-context-item"
        onClick={() => {
          copyKeys(Array.from(selectedKeys));
          onClose();
        }}
      >
        Copy
      </button>
      <button
        type="button"
        className="klc-context-item"
        onClick={() => {
          pasteKeys();
          onClose();
        }}
      >
        Paste
      </button>
      <button
        type="button"
        className="klc-context-item"
        onClick={() => {
          onClose();
          dispatchEditorAction('open-mirror');
        }}
      >
        Mirror...
      </button>

      <div className="klc-context-divider" />
      <div className="klc-context-sublabel">Change Shape</div>
      <div className="klc-context-chips">
        {CONTEXT_SHAPES.map((name) => (
          <button
            key={name}
            type="button"
            className="klc-context-chip"
            onClick={() => handleShape(name)}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="klc-context-divider" />
      <div className="klc-context-row">
        <button type="button" className="klc-context-chip" onClick={() => handleRotate(-15)}>
          Rotate -15°
        </button>
        <button type="button" className="klc-context-chip" onClick={() => handleRotate(15)}>
          Rotate +15°
        </button>
        <button type="button" className="klc-context-chip" onClick={() => handleRotate(null)}>
          0°
        </button>
      </div>

      <div className="klc-context-divider" />
      <button
        type="button"
        className="klc-context-item"
        onClick={() => {
          updateKeys(selectedList.map((k) => ({ id: k.id, changes: { ghost: !first?.ghost } })));
          saveToHistory();
          onClose();
        }}
      >
        {first?.ghost ? 'Unmark Ghost Key' : 'Mark as Ghost Key'}
      </button>
      <button
        type="button"
        className="klc-context-item"
        onClick={() => {
          updateKeys(selectedList.map((k) => ({ id: k.id, changes: { decal: !first?.decal } })));
          saveToHistory();
          onClose();
        }}
      >
        {first?.decal ? 'Unmark Decal' : 'Mark as Decal'}
      </button>

      <div className="klc-context-divider" />
      <button
        type="button"
        className="klc-context-item klc-context-danger"
        onClick={() => {
          deleteKeys(Array.from(selectedKeys));
          saveToHistory();
          onClose();
        }}
      >
        Delete
      </button>
    </div>,
    document.body
  );
};

export default KeyContextMenu;
