import { useEffect } from 'react';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import { duplicateKey } from '../utils/keyUtils';
import { dispatchEditorAction, isTourOpen } from '../components/tour/tourStorage';
import { isTypingTarget } from '../utils/shortcuts';

export const useKeyboardShortcuts = () => {
  const selectedKeys = useKeyboardStore((state) => state.selectedKeys);
  const keyboard = useKeyboardStore((state) => state.keyboard);
  const undo = useKeyboardStore((state) => state.undo);
  const redo = useKeyboardStore((state) => state.redo);
  const deleteKeys = useKeyboardStore((state) => state.deleteKeys);
  const addKey = useKeyboardStore((state) => state.addKey);
  const selectAll = useKeyboardStore((state) => state.selectAll);
  const clearSelection = useKeyboardStore((state) => state.clearSelection);
  const saveToHistory = useKeyboardStore((state) => state.saveToHistory);
  const updateKeys = useKeyboardStore((state) => state.updateKeys);
  const copyKeys = useKeyboardStore((state) => state.copyKeys);
  const pasteKeys = useKeyboardStore((state) => state.pasteKeys);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Disable editor shortcuts while a guided tour is open.
      if (isTourOpen()) {
        return;
      }

      // Command Palette: Ctrl/Cmd + K works anywhere (even from inputs)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatchEditorAction('open-command-palette');
        return;
      }

      // Don't handle shortcuts when typing in input fields.
      if (isTypingTarget(e.target)) {
        return;
      }

      // Zoom shortcuts (+/=, -, 0)
      if ((e.key === '+' || e.key === '=') && !e.altKey) {
        e.preventDefault();
        dispatchEditorAction('zoom-in');
        return;
      }
      if (e.key === '-' && !e.altKey) {
        e.preventDefault();
        dispatchEditorAction('zoom-out');
        return;
      }
      if (e.key === '0' && !e.altKey) {
        e.preventDefault();
        dispatchEditorAction('zoom-fit');
        return;
      }

      // Help: "?" opens Keyboard Shortcuts modal
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        dispatchEditorAction('open-shortcuts');
        return;
      }

      // Undo
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }

      // Redo
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
        return;
      }

      // Select All
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        selectAll();
        return;
      }

      // Delete
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (selectedKeys.size > 0) {
          deleteKeys(Array.from(selectedKeys));
          saveToHistory();
        }
        return;
      }

      // Duplicate
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const selectedKeysList = Array.from(selectedKeys)
          .map((id) => keyboard.keys.find((k) => k.id === id))
          .filter(Boolean) as typeof keyboard.keys;

        if (selectedKeysList.length > 0) {
          const bottomKey = keyboard.keys.reduce((prev, current) =>
            prev.y + prev.height > current.y + current.height ? prev : current
          );
          const newY = bottomKey.y + bottomKey.height;
          const topSelectedKey = selectedKeysList.reduce((prev, current) =>
            prev.y < current.y ? prev : current
          );
          const yOffset = newY - topSelectedKey.y;

          selectedKeysList.forEach((key) => {
            const newKey = duplicateKey(key, { x: 0, y: yOffset });
            addKey(newKey);
          });
          saveToHistory();
        }
        return;
      }

      // Copy
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        if (selectedKeys.size > 0) {
          copyKeys(Array.from(selectedKeys));
        }
        return;
      }

      // Paste
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteKeys();
        return;
      }

      // Escape - Clear selection
      if (e.key === 'Escape') {
        clearSelection();
        return;
      }

      // Arrow keys - Move or resize selected keys
      if (selectedKeys.size > 0 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();

        if (e.ctrlKey || e.metaKey) {
          const delta = e.shiftKey ? 0.5 : 0.25;
          let dw = 0;
          let dh = 0;

          switch (e.key) {
            case 'ArrowUp': dh = delta; break;
            case 'ArrowDown': dh = -delta; break;
            case 'ArrowLeft': dw = -delta; break;
            case 'ArrowRight': dw = delta; break;
          }

          const updates = Array.from(selectedKeys)
            .map((keyId) => {
              const key = keyboard.keys.find((k) => k.id === keyId);
              if (!key) return null;
              return {
                id: keyId,
                changes: {
                  width: Math.max(0.25, key.width + dw),
                  height: Math.max(0.25, key.height + dh),
                },
              };
            })
            .filter(Boolean) as Array<{ id: string; changes: Record<string, number> }>;

          updateKeys(updates);
          saveToHistory();
        } else {
          const delta = e.altKey ? 0.125 : e.shiftKey ? 1 : 0.25;
          let dx = 0;
          let dy = 0;

          switch (e.key) {
            case 'ArrowUp': dy = -delta; break;
            case 'ArrowDown': dy = delta; break;
            case 'ArrowLeft': dx = -delta; break;
            case 'ArrowRight': dx = delta; break;
          }

          const updates = Array.from(selectedKeys)
            .map((keyId) => {
              const key = keyboard.keys.find((k) => k.id === keyId);
              if (!key) return null;
              return {
                id: keyId,
                changes: {
                  x: key.x + dx,
                  y: key.y + dy,
                },
              };
            })
            .filter(Boolean) as Array<{ id: string; changes: Record<string, number> }>;

          updateKeys(updates);
          saveToHistory();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedKeys,
    keyboard.keys,
    undo,
    redo,
    deleteKeys,
    addKey,
    selectAll,
    clearSelection,
    saveToHistory,
    updateKeys,
    copyKeys,
    pasteKeys,
  ]);
};
