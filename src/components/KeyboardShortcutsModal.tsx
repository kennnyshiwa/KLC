import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { getGroupedShortcuts } from '../utils/shortcuts';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shortcuts = getGroupedShortcuts();

  return (
    <div className="modal-overlay" onClick={onClose} data-testid="shortcuts-modal-overlay">
      <div
        className="modal-content shortcuts-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Keyboard Shortcuts</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close shortcuts">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="shortcuts-grid">
            {shortcuts.map((section) => (
              <div key={section.category} className="shortcuts-section">
                <h3>{section.category}</h3>
                <div className="shortcuts-list">
                  {section.items.map((shortcut) => (
                    <div key={shortcut.id} className="shortcut-item">
                      <span className="shortcut-keys">{shortcut.formattedKeys}</span>
                      <span className="shortcut-description">{shortcut.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default KeyboardShortcutsModal;
