import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Plus, ChevronDown, Search } from 'lucide-react';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import { generateKeyId } from '../utils/keyUtils';
import { Key } from '../types';
import {
  KEY_TEMPLATES,
  matchesTemplateQuery,
  type KeyTemplate,
} from '../constants/keyTemplates';
import KeyTemplatePreview from './KeyTemplatePreview';

const horizontalBounds = (key: KeyTemplate | Key) => ({
  left: Math.min(0, key.x2 ?? 0),
  right: Math.max(key.width, (key.x2 ?? 0) + (key.width2 ?? key.width)),
});

export function addTemplateToStore(template: KeyTemplate, quantity = 1) {
  const store = useKeyboardStore.getState();
  const { keyboard, selectedKeys, lastModifiedKeyId, addKey, updateKeys } = store;

  const footprint = horizontalBounds(template);
  let newX = Math.abs(footprint.left);
  let newY = 0;

  const needsTopSpace = template.y2 && template.y2 < 0;
  const minRequiredY = needsTopSpace ? Math.abs(template.y2!) : 0;

  if (keyboard.keys.length > 0) {
    if (template.isLabel) {
      const existingSpecificRowLabel = keyboard.keys.find(
        (key) =>
          key.decal &&
          key.ghost &&
          key.color === 'transparent' &&
          key.labels &&
          key.labels[0] === template.label
      );
      if (existingSpecificRowLabel) {
        alert(`Row label ${template.label} already exists`);
        return;
      }

      const anyRowLabelsExist = keyboard.keys.some(
        (key) => key.decal && key.ghost && key.color === 'transparent'
      );
      if (!anyRowLabelsExist) {
        const shiftAmount = 1.25;
        const updates = keyboard.keys
          .filter((key) => !(key.decal && key.ghost && key.color === 'transparent'))
          .map((key) => ({ id: key.id, changes: { x: key.x + shiftAmount } }));
        if (updates.length > 0) {
          updateKeys(updates);
        }
      }

      newX = 0;
      if (template.label === 'SP') {
        newY = 5;
      } else {
        const rowNumber = parseInt(template.label?.replace('R', '') || '1', 10);
        const rowYPositions = [0, 1, 2, 3, 4];
        newY = rowYPositions[rowNumber - 1] || 0;
      }
    } else {
      let referenceKey: Key | null | undefined = null;
      if (selectedKeys.size > 0) {
        const selectedId = Array.from(selectedKeys)[0];
        referenceKey = keyboard.keys.find((k) => k.id === selectedId);
      } else if (lastModifiedKeyId) {
        referenceKey = keyboard.keys.find((k) => k.id === lastModifiedKeyId);
      }
      if (!referenceKey) {
        referenceKey = keyboard.keys.reduce((prev, current) => {
          const prevRight = prev.x + horizontalBounds(prev).right;
          const currRight = current.x + horizontalBounds(current).right;
          if (Math.abs(prev.y - current.y) < 0.1) {
            return currRight > prevRight ? current : prev;
          }
          return current.y > prev.y ? current : prev;
        });
      }

      newX = referenceKey.x + horizontalBounds(referenceKey).right - footprint.left;
      newY = Math.max(minRequiredY, referenceKey.y);

      const newRight = newX + footprint.right;
      const newLeft = newX + footprint.left;
      const hasOverlap = keyboard.keys.some((key) => {
        const kb = horizontalBounds(key);
        const xOverlap = newLeft < key.x + kb.right && newRight > key.x + kb.left;
        const yOverlap = newY < key.y + key.height && newY + template.height > key.y;
        return xOverlap && yOverlap;
      });

      if (hasOverlap) {
        const rowKeys = keyboard.keys.filter((k) => Math.abs(k.y - newY) < 0.5);
        if (rowKeys.length > 0) {
          const rightmost = rowKeys.reduce((prev, current) => {
            const pr = prev.x + horizontalBounds(prev).right;
            const cr = current.x + horizontalBounds(current).right;
            return cr > pr ? current : prev;
          });
          newX = rightmost.x + horizontalBounds(rightmost).right - footprint.left;
        }
      }
    }
  } else {
    newY = Math.max(minRequiredY, 0);
  }

  for (let i = 0; i < quantity; i++) {
    const newKey: Key = {
      id: generateKeyId(),
      x: newX,
      y: newY,
      width: template.width,
      height: template.height,
      width2: template.width2,
      height2: template.height2,
      x2: template.x2,
      y2: template.y2,
      stepped: template.stepped,
      steppedCenter: template.steppedCenter,
      labels: template.isLabel
        ? [template.label || '']
        : template.isLED || template.isEncoder
        ? []
        : [''],
      color: template.isLabel
        ? 'transparent'
        : template.isLED
        ? '#ff0000'
        : template.isEncoder
        ? '#888888'
        : '#f9f9f9',
      textColor: ['#000000'],
      profile: template.isLED ? 'LED' : template.isEncoder ? 'ENCODER' : 'DCS',
      decal: template.isLabel || false,
      ghost: template.isLabel || false,
    };

    addKey(newKey);
    newX += footprint.right - footprint.left;
  }
}

const AddKeyMenu: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [search, setSearch] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      if ((e as CustomEvent).detail?.action === 'open-add-key') {
        setIsOpen(true);
      }
    };
    window.addEventListener('klc:editor-action', handler);
    return () => window.removeEventListener('klc:editor-action', handler);
  }, []);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 30);
    } else {
      setSearch('');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const filteredCategories = useMemo(() => {
    return Object.entries(KEY_TEMPLATES)
      .map(([category, templates]) => [
        category,
        templates.filter((t) => matchesTemplateQuery(t, category, search)),
      ] as const)
      .filter(([, templates]) => templates.length > 0);
  }, [search]);

  const handleAddKey = (template: KeyTemplate) => {
    addTemplateToStore(template, quantity);
    setIsOpen(false);
    setQuantity(1);
  };

  return (
    <div className="add-key-menu-container" ref={menuRef} data-tour="add-key">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="toolbar-btn toolbar-btn-with-text"
        title="Add Key"
        aria-label="Add Key"
        aria-expanded={isOpen}
      >
        <Plus size={16} />
        <span>Add Key</span>
        <ChevronDown size={13} />
      </button>

      {isOpen && (
        <div className="add-key-menu" data-testid="add-key-dropdown">
          <div className="add-key-search-row">
            <Search size={14} className="add-key-search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              className="add-key-search-input"
              placeholder="Search keys (ISO, BAE, knob...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="add-key-search"
              aria-label="Search key templates"
            />
          </div>
          <div className="add-key-quantity">
            <label htmlFor="add-key-qty">Quantity:</label>
            <input
              id="add-key-qty"
              type="number"
              min="1"
              max="100"
              value={quantity}
              onChange={(e) =>
                setQuantity(Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1)))
              }
              className="quantity-input"
            />
          </div>
          {filteredCategories.length === 0 ? (
            <div className="add-key-empty">No matching key templates</div>
          ) : (
            filteredCategories.map(([category, templates]) => (
              <div key={category} className="add-key-category">
                <div className="add-key-category-header">{category}</div>
                {templates.map((template) => (
                  <button
                    key={template.name}
                    className="add-key-menu-item"
                    onClick={() => handleAddKey(template)}
                  >
                    <KeyTemplatePreview template={template} />
                    <span className="add-key-item-name">{template.name}</span>
                    {quantity > 1 && <span className="quantity-badge"> ×{quantity}</span>}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default AddKeyMenu;
