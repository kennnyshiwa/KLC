import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import { useAuth } from '../contexts/AuthContext';
import { parseKLE } from '../utils/kleParser';
import { presetLayouts } from '../constants/presetLayouts';
import RawDataModal from './RawDataModal';
import SaveLayoutModal from './SaveLayoutModal';
import KeyboardShortcutsModal from './KeyboardShortcutsModal';
import PlateGeneratorModal from './PlateGeneratorModal';
import PhotoImportModal from './PhotoImportModal';
import { exportToKLE2String, importFromKLE2String } from '../utils/kle2Serializer';
import { importOriginalKLEFile } from '../utils/originalKLEParser';
import { exportToKLEString } from '../utils/kleExporter';
import { exportToVialString } from '../utils/vialExporter';
import { importFromVialString } from '../utils/vialImporter';
import { initializeFonts } from '../utils/fontManager';
import { saveAs } from 'file-saver';
import { dispatchEditorAction, resetAllHints, startTour } from './tour/tourStorage';
import { findKeyTemplate } from '../constants/keyTemplates';
import { addTemplateToStore } from './AddKeyMenu';
import { duplicateKey } from '../utils/keyUtils';
import { formatShortcutKeys } from '../utils/shortcuts';

const MenuBar: React.FC = () => {
  const navigate = useNavigate();
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);
  const [showRawDataModal, setShowRawDataModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showSaveAsModal, setShowSaveAsModal] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showPlateModal, setShowPlateModal] = useState(false);
  const [showPhotoImportModal, setShowPhotoImportModal] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  
  const keyboard = useKeyboardStore((state) => state.keyboard);
  const setKeyboard = useKeyboardStore((state) => state.setKeyboard);
  const clearSelection = useKeyboardStore((state) => state.clearSelection);
  const saveToHistory = useKeyboardStore((state) => state.saveToHistory);
  const undo = useKeyboardStore((state) => state.undo);
  const redo = useKeyboardStore((state) => state.redo);
  const currentLayoutId = useKeyboardStore((state) => state.currentLayoutId);
  const setCurrentLayoutId = useKeyboardStore((state) => state.setCurrentLayoutId);
  const selectAll = useKeyboardStore((state) => state.selectAll);
  const selectedKeys = useKeyboardStore((state) => state.selectedKeys);
  const copyKeys = useKeyboardStore((state) => state.copyKeys);
  const pasteKeys = useKeyboardStore((state) => state.pasteKeys);
  const deleteKeys = useKeyboardStore((state) => state.deleteKeys);
  const addKey = useKeyboardStore((state) => state.addKey);
  const updateEditorSettings = useKeyboardStore((state) => state.updateEditorSettings);
  const editorSettings = useKeyboardStore((state) => state.editorSettings);
  
  const { user } = useAuth();

  // Respond to global editor actions (shortcuts, empty-state hints, What's New)
  useEffect(() => {
    const handler = (e: Event) => {
      const action = (e as CustomEvent).detail?.action as string | undefined;
      if (action === 'open-shortcuts') setShowShortcutsModal(true);
      else if (action === 'open-plate') setShowPlateModal(true);
      else if (action === 'open-photo-import') setShowPhotoImportModal(true);
      else if (action === 'open-raw-data') setShowRawDataModal(true);
      else if (action === 'open-presets') { setActiveMenu('file'); setActiveSubmenu('presets'); }
    };
    window.addEventListener('klc:editor-action', handler);
    return () => window.removeEventListener('klc:editor-action', handler);
  }, []);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setActiveMenu(null);
        setActiveSubmenu(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePresetSelect = (presetName: string) => {
    const preset = parseKLE(presetLayouts[presetName as keyof typeof presetLayouts]);
    preset.meta.name = presetName;
    setKeyboard(preset);
    setCurrentLayoutId(null); // Clear current layout ID when loading preset
    clearSelection();
    saveToHistory();
    setActiveMenu(null);
  };

  const handleExportJSON = () => {
    try {
      const jsonString = exportToKLE2String(keyboard);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const filename = `${keyboard.meta.name || 'keyboard'}_klc.json`;
      saveAs(blob, filename);
      setActiveMenu(null);
    } catch (error) {
      alert('Error exporting keyboard: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const handleExportOriginalKLE = () => {
    try {
      const jsonString = exportToKLEString(keyboard, editorSettings.krkMode || false);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const filename = `${keyboard.meta.name || 'keyboard'}.json`;
      saveAs(blob, filename);
      setActiveMenu(null);
    } catch (error) {
      alert('Error exporting keyboard: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const handleExportVial = () => {
    try {
      const jsonString = exportToVialString(keyboard);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const filename = `${keyboard.meta.name || 'keyboard'}_vial.json`;
      saveAs(blob, filename);
      setActiveMenu(null);
    } catch (error) {
      alert('Error exporting to Vial: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const handleImportVial = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';

    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const imported = importFromVialString(text);

        // Enable Vial mode since we're importing a Vial file
        const { updateEditorSettings, markAsSaved } = useKeyboardStore.getState();
        updateEditorSettings({ vialMode: true });

        setKeyboard(imported);
        setCurrentLayoutId(null);
        clearSelection();
        saveToHistory();
        markAsSaved();
        setActiveMenu(null);

      } catch (error) {
        alert('Error importing Vial file: ' + (error instanceof Error ? error.message : 'Unknown error'));
      }
    };

    input.click();
  };

  const handleNew = () => {
    if (useKeyboardStore.getState().checkUnsavedChanges()) {
      if (!window.confirm('You have unsaved changes. Are you sure you want to create a new layout?')) {
        return;
      }
    }
    
    // Create a new empty keyboard
    const newKeyboard = {
      meta: {
        name: 'Untitled Layout'
      },
      keys: []
    };
    
    setKeyboard(newKeyboard);
    setCurrentLayoutId(null); // Clear the current layout ID
    setActiveMenu(null);
  };

  const handleImportJSON = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      
      try {
        const text = await file.text();
        const imported = importFromKLE2String(text);
        
        setKeyboard(imported);
        setCurrentLayoutId(null); // Clear current layout ID on import
        clearSelection();
        saveToHistory();
        setActiveMenu(null);
        
      } catch (error) {
        alert('Error importing file: ' + (error instanceof Error ? error.message : 'Unknown error'));
      }
    };
    
    input.click();
  };

  const handleImportOriginalKLE = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      
      try {
        const imported = await importOriginalKLEFile(file);
        console.log('Imported keyboard:', imported);
        console.log('Has KRK data?', (imported as any).hasKrkData);
        
        // Check if KRK data was detected and enable KRK mode
        if ((imported as any).hasKrkData) {
          console.log('Enabling KRK mode');
          const { updateEditorSettings } = useKeyboardStore.getState();
          updateEditorSettings({ krkMode: true });
        }
        
        // Mark as saved since this is a fresh import
        const { markAsSaved } = useKeyboardStore.getState();
        
        
        setKeyboard(imported);
        setCurrentLayoutId(null); // Clear current layout ID on import
        clearSelection();
        saveToHistory();
        markAsSaved();
        setActiveMenu(null);
        
        
        // Reset debug counters
        (window as any).renderCount = 0;
        (window as any).requestRenderCount = 0;
        (window as any).iconDebugCount = 0;
        (window as any).iconKeyCount = 0;
        (window as any).htmlLabelCount = 0;
        (window as any).parserCheckDone = false;
        (window as any).iconParserDebug = false;
        (window as any).iconMatchDebug = false;
        
        // First ensure fonts are loaded
        await initializeFonts();
        
        
        // Force a complete re-render by updating a key
        setTimeout(() => {
          const store = useKeyboardStore.getState();
          
          // Find a key with an icon and force update it
          const keyWithIcon = imported.keys.find(k => 
            k.labels.some(l => l && l.includes('<span'))
          );
          
          if (keyWithIcon) {
            // Update the key with its own data to trigger re-render
            store.updateKey(keyWithIcon.id, { 
              labels: [...keyWithIcon.labels] 
            });
          }
          
        }, 200);
        
      } catch (error) {
        alert('Error importing original KLE file: ' + (error instanceof Error ? error.message : 'Unknown error'));
      }
    };
    
    input.click();
  };

  const closeMenus = () => {
    setActiveMenu(null);
    setActiveSubmenu(null);
  };

  const toggleMenu = (name: string) => {
    if (activeMenu === name) {
      closeMenus();
    } else {
      setActiveMenu(name);
      setActiveSubmenu(null);
    }
  };

  const handleDuplicateSelected = () => {
    const list = Array.from(selectedKeys)
      .map((id) => keyboard.keys.find((k) => k.id === id))
      .filter((k): k is NonNullable<typeof k> => Boolean(k));
    if (list.length === 0) return;
    const bottomKey = keyboard.keys.reduce((prev, curr) =>
      prev.y + prev.height > curr.y + curr.height ? prev : curr
    );
    const topSel = list.reduce((prev, curr) => (prev.y < curr.y ? prev : curr));
    const yOffset = bottomKey.y + bottomKey.height - topSel.y;
    list.forEach((key) => addKey(duplicateKey(key, { x: 0, y: yOffset })));
    saveToHistory();
    closeMenus();
  };

  const handleQuickInsert = (templateName: string) => {
    const t = findKeyTemplate(templateName);
    if (t) addTemplateToStore(t, 1);
    closeMenus();
  };

  return (
    <>
      <div className="menu-bar" ref={menuRef}>
        {/* FILE */}
        <div className="menu-item" data-tour="file-menu" onClick={() => toggleMenu('file')}>
          <span>File</span>
          <ChevronDown size={14} />
          {activeMenu === 'file' && (
            <div className="menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <button className="menu-dropdown-item" onClick={() => { handleNew(); closeMenus(); }}>
                New
              </button>
              {user && (
                <>
                  <div className="menu-dropdown-separator" />
                  <button className="menu-dropdown-item" onClick={() => { setShowSaveModal(true); closeMenus(); }}>
                    Save...
                  </button>
                  <button className="menu-dropdown-item" onClick={() => { setShowSaveAsModal(true); closeMenus(); }}>
                    Save As...
                  </button>
                </>
              )}
              <div className="menu-dropdown-separator" />

              {/* Presets submenu */}
              <div
                className="menu-submenu-wrapper"
                data-tour="presets-menu"
                onMouseEnter={() => setActiveSubmenu('presets')}
              >
                <button
                  type="button"
                  className="menu-dropdown-item menu-submenu-trigger"
                  data-testid="file-presets-submenu"
                  onClick={() => setActiveSubmenu(activeSubmenu === 'presets' ? null : 'presets')}
                >
                  <span>Presets</span>
                  <ChevronRight size={13} />
                </button>
                {activeSubmenu === 'presets' && (
                  <div className="menu-submenu" data-testid="file-presets-list">
                    {Object.keys(presetLayouts).map((presetName) => (
                      <button
                        key={presetName}
                        className="menu-dropdown-item"
                        onClick={() => { handlePresetSelect(presetName); closeMenus(); }}
                      >
                        {presetName}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Import submenu */}
              <div
                className="menu-submenu-wrapper"
                onMouseEnter={() => setActiveSubmenu('import')}
              >
                <button
                  type="button"
                  className="menu-dropdown-item menu-submenu-trigger"
                  data-testid="file-import-submenu"
                  onClick={() => setActiveSubmenu(activeSubmenu === 'import' ? null : 'import')}
                >
                  <span>Import</span>
                  <ChevronRight size={13} />
                </button>
                {activeSubmenu === 'import' && (
                  <div className="menu-submenu">
                    <button className="menu-dropdown-item" onClick={() => { handleImportOriginalKLE(); closeMenus(); }}>
                      Import from KLE (.json)
                    </button>
                    <button className="menu-dropdown-item" onClick={() => { handleImportVial(); closeMenus(); }}>
                      Import from Vial (.vil)
                    </button>
                    <button className="menu-dropdown-item" onClick={() => { handleImportJSON(); closeMenus(); }}>
                      Import KLC (.json)
                    </button>
                    <div className="menu-dropdown-separator" />
                    <button
                      className="menu-dropdown-item"
                      data-testid="file-menu-photo-import-btn"
                      onClick={() => { setShowPhotoImportModal(true); closeMenus(); }}
                    >
                      Import from Photo (Experimental)...
                    </button>
                    {user && (
                      <button className="menu-dropdown-item" onClick={() => { navigate('/import-gists'); closeMenus(); }}>
                        Import from KLE Gists
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Export submenu */}
              <div
                className="menu-submenu-wrapper"
                onMouseEnter={() => setActiveSubmenu('export')}
              >
                <button
                  type="button"
                  className="menu-dropdown-item menu-submenu-trigger"
                  data-testid="file-export-submenu"
                  onClick={() => setActiveSubmenu(activeSubmenu === 'export' ? null : 'export')}
                >
                  <span>Export</span>
                  <ChevronRight size={13} />
                </button>
                {activeSubmenu === 'export' && (
                  <div className="menu-submenu">
                    <button className="menu-dropdown-item" onClick={() => { handleExportOriginalKLE(); closeMenus(); }}>
                      Export to KLE (.json)
                    </button>
                    <button className="menu-dropdown-item" onClick={() => { handleExportVial(); closeMenus(); }}>
                      Export to Vial (.vil)
                    </button>
                    <button className="menu-dropdown-item" onClick={() => { handleExportJSON(); closeMenus(); }}>
                      Export KLC (.json)
                    </button>
                    <div className="menu-dropdown-separator" />
                    <button className="menu-dropdown-item" onClick={() => { dispatchEditorAction('export-png'); closeMenus(); }}>
                      Export as PNG
                    </button>
                    <button className="menu-dropdown-item" onClick={() => { dispatchEditorAction('export-svg'); closeMenus(); }}>
                      Export as SVG
                    </button>
                    <button
                      className="menu-dropdown-item"
                      data-testid="file-menu-plate-btn"
                      onClick={() => { setShowPlateModal(true); closeMenus(); }}
                    >
                      Generate Plate (SVG / DXF)...
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* EDIT */}
        <div className="menu-item" onClick={() => toggleMenu('edit')}>
          <span>Edit</span>
          <ChevronDown size={14} />
          {activeMenu === 'edit' && (
            <div className="menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <button className="menu-dropdown-item" onClick={() => { undo(); closeMenus(); }}>
                Undo <span className="menu-shortcut">{formatShortcutKeys('Mod+Z')}</span>
              </button>
              <button className="menu-dropdown-item" onClick={() => { redo(); closeMenus(); }}>
                Redo <span className="menu-shortcut">{formatShortcutKeys('Mod+Y')}</span>
              </button>
              <div className="menu-dropdown-separator" />
              <button className="menu-dropdown-item" disabled={selectedKeys.size === 0} onClick={() => { copyKeys(Array.from(selectedKeys)); closeMenus(); }}>
                Copy <span className="menu-shortcut">{formatShortcutKeys('Mod+C')}</span>
              </button>
              <button className="menu-dropdown-item" onClick={() => { pasteKeys(); closeMenus(); }}>
                Paste <span className="menu-shortcut">{formatShortcutKeys('Mod+V')}</span>
              </button>
              <button className="menu-dropdown-item" disabled={selectedKeys.size === 0} onClick={handleDuplicateSelected}>
                Duplicate <span className="menu-shortcut">{formatShortcutKeys('Mod+D')}</span>
              </button>
              <button className="menu-dropdown-item" disabled={selectedKeys.size === 0} onClick={() => { deleteKeys(Array.from(selectedKeys)); saveToHistory(); closeMenus(); }}>
                Delete <span className="menu-shortcut">Del</span>
              </button>
              <div className="menu-dropdown-separator" />
              <button className="menu-dropdown-item" onClick={() => { selectAll(); closeMenus(); }}>
                Select All <span className="menu-shortcut">{formatShortcutKeys('Mod+A')}</span>
              </button>
              <button className="menu-dropdown-item" disabled={selectedKeys.size === 0} onClick={() => { clearSelection(); closeMenus(); }}>
                Clear Selection <span className="menu-shortcut">Esc</span>
              </button>
              <div className="menu-dropdown-separator" />
              <button className="menu-dropdown-item" disabled={selectedKeys.size === 0} onClick={() => { dispatchEditorAction('open-mirror'); closeMenus(); }}>
                Mirror Selected Keys...
              </button>
            </div>
          )}
        </div>

        {/* INSERT */}
        <div className="menu-item" onClick={() => toggleMenu('insert')}>
          <span>Insert</span>
          <ChevronDown size={14} />
          {activeMenu === 'insert' && (
            <div className="menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <button className="menu-dropdown-item" onClick={() => handleQuickInsert('1u')}>1u Key</button>
              <button className="menu-dropdown-item" onClick={() => handleQuickInsert('2u')}>2u Key</button>
              <button className="menu-dropdown-item" onClick={() => handleQuickInsert('6.25u Space')}>6.25u Spacebar</button>
              <div className="menu-dropdown-separator" />
              <button className="menu-dropdown-item" onClick={() => handleQuickInsert('ISO Enter')}>ISO Enter</button>
              <button className="menu-dropdown-item" onClick={() => handleQuickInsert('Stepped Caps')}>Stepped Caps Lock</button>
              <button className="menu-dropdown-item" onClick={() => handleQuickInsert('Big Ass Enter')}>Big Ass Enter</button>
              <div className="menu-dropdown-separator" />
              <button className="menu-dropdown-item" onClick={() => handleQuickInsert('19mm Encoder')}>19mm Rotary Encoder</button>
              <button className="menu-dropdown-item" onClick={() => handleQuickInsert('3mm LED')}>3mm LED Indicator</button>
              <button className="menu-dropdown-item" onClick={() => handleQuickInsert('R1 Label')}>Row Label (R1)</button>
              <div className="menu-dropdown-separator" />
              <button className="menu-dropdown-item" onClick={() => { closeMenus(); dispatchEditorAction('open-add-key'); }}>
                Browse All 40 Templates...
              </button>
            </div>
          )}
        </div>

        {/* VIEW */}
        <div className="menu-item" onClick={() => toggleMenu('view')}>
          <span>View</span>
          <ChevronDown size={14} />
          {activeMenu === 'view' && (
            <div className="menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <button className="menu-dropdown-item" onClick={() => { setShowRawDataModal(true); closeMenus(); }}>
                Raw Data Editor
              </button>
              <button className="menu-dropdown-item" onClick={() => { navigate('/public-layouts'); closeMenus(); }}>
                Browse Public Layouts
              </button>
              <div className="menu-dropdown-separator" />
              <button className="menu-dropdown-item" onClick={() => { updateEditorSettings({ snapToGrid: !editorSettings.snapToGrid }); closeMenus(); }}>
                Snap to Grid {editorSettings.snapToGrid ? '✓' : ''}
              </button>
              <button className="menu-dropdown-item" onClick={() => { updateEditorSettings({ showStabilizerPositions: !editorSettings.showStabilizerPositions }); closeMenus(); }}>
                Show Stabilizers {editorSettings.showStabilizerPositions ? '✓' : ''}
              </button>
              <div className="menu-dropdown-separator" />
              <button className="menu-dropdown-item" onClick={() => { dispatchEditorAction('zoom-in'); closeMenus(); }}>
                Zoom In <span className="menu-shortcut">+</span>
              </button>
              <button className="menu-dropdown-item" onClick={() => { dispatchEditorAction('zoom-out'); closeMenus(); }}>
                Zoom Out <span className="menu-shortcut">-</span>
              </button>
              <button className="menu-dropdown-item" onClick={() => { dispatchEditorAction('zoom-fit'); closeMenus(); }}>
                Fit to Window <span className="menu-shortcut">0</span>
              </button>
            </div>
          )}
        </div>

        {/* TOOLS */}
        <div className="menu-item" data-tour="tools-menu" onClick={() => toggleMenu('tools')}>
          <span>Tools</span>
          <ChevronDown size={14} />
          {activeMenu === 'tools' && (
            <div className="menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <button
                className="menu-dropdown-item"
                data-testid="tools-menu-plate-btn"
                onClick={() => { setShowPlateModal(true); closeMenus(); }}
              >
                Generate Plate (SVG / DXF)...
              </button>
              <button
                className="menu-dropdown-item"
                data-testid="tools-menu-photo-import-btn"
                onClick={() => { setShowPhotoImportModal(true); closeMenus(); }}
              >
                Import from Photo (Experimental)...
              </button>
              <div className="menu-dropdown-separator" />
              <button className="menu-dropdown-item" onClick={() => { setShowRawDataModal(true); closeMenus(); }}>
                Raw Data Editor
              </button>
              <button className="menu-dropdown-item" disabled={selectedKeys.size === 0} onClick={() => { dispatchEditorAction('open-mirror'); closeMenus(); }}>
                Mirror Selected Keys...
              </button>
              <button className="menu-dropdown-item" onClick={() => { dispatchEditorAction('open-bottom-row'); closeMenus(); }}>
                Bottom Row Variants...
              </button>
            </div>
          )}
        </div>

        {/* HELP */}
        <div className="menu-item" data-tour="help-menu" onClick={() => toggleMenu('help')}>
          <span>Help</span>
          <ChevronDown size={14} />
          {activeMenu === 'help' && (
            <div className="menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <button
                className="menu-dropdown-item"
                data-testid="help-take-tour-btn"
                onClick={() => { closeMenus(); startTour('main'); }}
              >
                Take the Tour
              </button>
              <div
                className="menu-submenu-wrapper"
                onMouseEnter={() => setActiveSubmenu('mini-tours')}
              >
                <button
                  type="button"
                  className="menu-dropdown-item menu-submenu-trigger"
                  data-testid="help-mini-tours-submenu"
                  onClick={() => setActiveSubmenu(activeSubmenu === 'mini-tours' ? null : 'mini-tours')}
                >
                  <span>Mini-Tours</span>
                  <ChevronRight size={13} />
                </button>
                {activeSubmenu === 'mini-tours' && (
                  <div className="menu-submenu" data-testid="help-mini-tours-list">
                    <button
                      className="menu-dropdown-item"
                      onClick={() => { closeMenus(); startTour('special-keys'); }}
                    >
                      Special Keys &amp; Encoders
                    </button>
                    <button
                      className="menu-dropdown-item"
                      onClick={() => { closeMenus(); startTour('legends'); }}
                    >
                      Legends &amp; Icons
                    </button>
                    <button
                      className="menu-dropdown-item"
                      onClick={() => { closeMenus(); startTour('plate'); }}
                    >
                      Plate Generator
                    </button>
                  </div>
                )}
              </div>
              <div className="menu-dropdown-separator" />
              <button
                className="menu-dropdown-item"
                data-testid="help-command-palette-btn"
                onClick={() => { closeMenus(); dispatchEditorAction('open-command-palette'); }}
              >
                Command Palette <span className="menu-shortcut">{formatShortcutKeys('Mod+K')}</span>
              </button>
              <button
                className="menu-dropdown-item"
                data-testid="help-shortcuts-btn"
                onClick={() => { setShowShortcutsModal(true); closeMenus(); }}
              >
                Keyboard Shortcuts <span className="menu-shortcut">?</span>
              </button>
              <div className="menu-dropdown-separator" />
              <button
                className="menu-dropdown-item"
                data-testid="help-reset-hints-btn"
                onClick={() => { resetAllHints(); closeMenus(); }}
              >
                Reset Tips &amp; Hints
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="menubar-palette-btn"
          data-testid="menubar-palette-btn"
          aria-label="Open Command Palette"
          title={`Command Palette (${formatShortcutKeys('Mod+K')})`}
          onClick={() => dispatchEditorAction('open-command-palette')}
        >
          <Search size={13} />
          <span>Search…</span>
          <kbd>{formatShortcutKeys('Mod+K')}</kbd>
        </button>
      </div>

      <RawDataModal isOpen={showRawDataModal} onClose={() => setShowRawDataModal(false)} />

      {showSaveModal && (
        <SaveLayoutModal
          onClose={() => setShowSaveModal(false)}
          layoutId={currentLayoutId || undefined}
        />
      )}

      {showSaveAsModal && (
        <SaveLayoutModal
          onClose={() => setShowSaveAsModal(false)}
          layoutId={undefined}
          isSaveAs={true}
        />
      )}

      <KeyboardShortcutsModal
        isOpen={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />

      <PlateGeneratorModal
        isOpen={showPlateModal}
        onClose={() => setShowPlateModal(false)}
      />

      <PhotoImportModal
        isOpen={showPhotoImportModal}
        onClose={() => setShowPhotoImportModal(false)}
      />
    </>
  );
};

export default MenuBar;
