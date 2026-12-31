import React, { useState, useEffect } from 'react';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import { Key, KeyProfile } from '../types';
import { ChevronDown, ChevronRight, ChevronLeft, Type, Plus, X, Search } from 'lucide-react';
import { KEY_TEMPLATES, findKeyTemplate, templateToShapeChanges } from '../constants/keyTemplates';
import { dismissHint, HINT_FIRST_SELECT_KEY, isHintDismissed } from './tour/tourStorage';
import { calculateNewPositionForRotationCenter } from '../utils/rotationUtils';
import ColorPicker from './ColorPicker';
import CharacterPicker from './CharacterPicker';
import SearchableIconPicker from './SearchableIconPicker';

const PROFILES: KeyProfile[] = ['DCS', 'DSA', 'SA', 'OEM', 'CHICKLET', 'FLAT', 'XDA', 'MA'];

// Available fonts for legends
const AVAILABLE_FONTS = [
  { value: '', label: 'Default (Arial)' },
  { value: 'trashcons', label: 'Icons (Trashcons)' },
  { value: 'GortonPerfected', label: 'Gorton Perfected' }
];

// Helper to determine if a key has dual legends that should be shown as top/bottom
const hasDualLegendAlignment = (key: Key): boolean => {
  // Check if the key has horizontal centering enabled and a dual legend in position 0
  return key.align !== undefined && 
         (key.align & 0x01) !== 0 && 
         !!key.labels[0] && 
         key.labels[0].includes('\n');
};

// Helper to get the dual legend parts
const getDualLegendParts = (label: string): [string, string] => {
  const parts = label.split('\n');
  return [parts[0] || '', parts[1] || ''];
};

interface PropertiesPanelProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

const PropertiesPanel: React.FC<PropertiesPanelProps> = ({ isCollapsed = false, onToggleCollapse }) => {
  const selectedKeys = useKeyboardStore((state) => state.selectedKeys);
  const keyboard = useKeyboardStore((state) => state.keyboard);
  const updateKeys = useKeyboardStore((state) => state.updateKeys);
  const updateMetadata = useKeyboardStore((state) => state.updateMetadata);
  const saveToHistory = useKeyboardStore((state) => state.saveToHistory);
  const editorSettings = useKeyboardStore((state) => state.editorSettings);
  
  const [expandedSections, setExpandedSections] = useState({
    keyboard: true,
    vialLabels: true,
    position: true,
    rotation: true,
    size: true,
    sizeAdvanced: false,
    legends: true,
    legendStyle: true,
    appearance: true,
    keyType: true,
    advanced: false,
    rowLabel: true,
  });
  const [propertySearch, setPropertySearch] = useState('');
  const [showCharPicker, setShowCharPicker] = useState(false);
  const [firstSelectHintDismissed, setFirstSelectHintDismissed] = useState(() =>
    isHintDismissed(HINT_FIRST_SELECT_KEY)
  );

  useEffect(() => {
    const onReset = () => setFirstSelectHintDismissed(false);
    window.addEventListener('klc:hints-reset', onReset);
    return () => window.removeEventListener('klc:hints-reset', onReset);
  }, []);
  const [charPickerTarget, setCharPickerTarget] = useState<number | null>(null);
  const [activeLegendField, setActiveLegendField] = useState<number | null>(null);
  const [legendMoveTo, setLegendMoveTo] = useState<number>(10);
  const setIsSettingRotationPoint = useKeyboardStore((state) => state.setIsSettingRotationPoint);
  const isRotationSectionExpanded = useKeyboardStore((state) => state.isRotationSectionExpanded);
  const setIsRotationSectionExpanded = useKeyboardStore((state) => state.setIsRotationSectionExpanded);
  
  // Local state for position inputs to allow temporary empty values
  const [localX, setLocalX] = useState<string>('');
  const [localY, setLocalY] = useState<string>('');

  const selectedKeysList = Array.from(selectedKeys)
    .map(id => keyboard.keys.find(k => k.id === id))
    .filter(Boolean) as Key[];

  const firstKey = selectedKeysList[0];
  
  // Check if the selected key is a row label (decal + ghost + transparent)
  const isRowLabel = firstKey && firstKey.decal && firstKey.ghost && firstKey.color === 'transparent';
  
  // Check if the selected key is an LED indicator
  const isLED = firstKey && firstKey.profile === 'LED';
  
  // Check if the selected key is an encoder
  const isEncoder = firstKey && firstKey.profile === 'ENCODER';
  
  // Sync local state with key values when selection changes
  useEffect(() => {
    if (firstKey) {
      setLocalX(firstKey.x.toString());
      setLocalY(firstKey.y.toString());
    }
    // Reset active legend field when selection changes
    setActiveLegendField(null);
  }, [firstKey?.id, firstKey?.x, firstKey?.y]);

  // Auto-collapse Layout Info when keys are selected so key properties sit at the top
  useEffect(() => {
    setExpandedSections((prev) => ({
      ...prev,
      keyboard: selectedKeys.size === 0,
    }));
  }, [selectedKeys.size === 0]);

  const handleChangeShape = (templateName: string) => {
    const template = findKeyTemplate(templateName);
    if (!template || selectedKeysList.length === 0) return;
    const changes = templateToShapeChanges(template);
    const updates = selectedKeysList.map((key) => ({
      id: key.id,
      changes: { ...changes },
    }));
    updateKeys(updates);
    saveToHistory();
  };

  const normalizedSearch = propertySearch.trim().toLowerCase();
  const sectionMatches = (_key: string, keywords: string) => {
    if (!normalizedSearch) return true;
    return keywords.toLowerCase().includes(normalizedSearch);
  };
  const isSectionOpen = (section: keyof typeof expandedSections) =>
    Boolean(normalizedSearch) || expandedSections[section];

  // Programmatic focus from Cmd-K Command Palette
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as
        | { section?: keyof typeof expandedSections | 'rotation'; selector?: string }
        | undefined;
      if (!detail) return;
      setPropertySearch('');
      if (detail.section === 'rotation') {
        setIsRotationSectionExpanded(true);
      } else if (detail.section) {
        setExpandedSections((prev) => ({ ...prev, [detail.section!]: true }));
      }
      if (detail.selector) {
        window.setTimeout(() => {
          const el = document.querySelector(detail.selector!) as HTMLElement | null;
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (typeof (el as HTMLInputElement).focus === 'function') {
              (el as HTMLInputElement).focus();
            }
          }
        }, 80);
      }
    };
    window.addEventListener('klc:focus-property', handler);
    return () => window.removeEventListener('klc:focus-property', handler);
  }, [setIsRotationSectionExpanded]);

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const handleKeyUpdate = (field: keyof Key, value: any, allowEmpty: boolean = false) => {
    // Skip update if value is invalid (unless explicitly allowed)
    if (!allowEmpty && (value === '' || (typeof value === 'number' && isNaN(value)))) {
      return;
    }

    // Special handling for position changes when multiple keys are selected
    if ((field === 'x' || field === 'y') && typeof value === 'number' && selectedKeysList.length > 1) {
      // Calculate the offset from the first selected key
      const referenceKey = selectedKeysList[0];
      const offset = value - referenceKey[field];

      // Apply the same offset to all selected keys to maintain relative positions
      const updates = selectedKeysList.map(key => ({
        id: key.id,
        changes: { [field]: key[field] + offset }
      }));

      updateKeys(updates);
      saveToHistory();
    }
    // Special handling for rotation_angle when multiple keys are selected
    else if (field === 'rotation_angle' && typeof value === 'number' && selectedKeysList.length > 1) {
      // Calculate the offset from the first selected key's rotation
      const referenceKey = selectedKeysList[0];
      const currentRotation = referenceKey.rotation_angle || 0;
      const rotationOffset = value - currentRotation;

      // Apply the same rotation offset to all selected keys to preserve individual angles
      const updates = selectedKeysList.map(key => ({
        id: key.id,
        changes: { rotation_angle: (key.rotation_angle || 0) + rotationOffset }
      }));

      updateKeys(updates);
      saveToHistory();
    }
    // Special handling for rotation center changes (rotation_x or rotation_y)
    else if ((field === 'rotation_x' || field === 'rotation_y') && typeof value === 'number') {
      const updates = selectedKeysList.map(key => {
        // Determine new rotation center
        const newRotationX = field === 'rotation_x' ? value : (key.rotation_x !== undefined ? key.rotation_x : key.x + key.width / 2);
        const newRotationY = field === 'rotation_y' ? value : (key.rotation_y !== undefined ? key.rotation_y : key.y + key.height / 2);

        // Calculate new position to maintain visual location
        const newPos = calculateNewPositionForRotationCenter(key, newRotationX, newRotationY);

        return {
          id: key.id,
          changes: {
            x: newPos.x,
            y: newPos.y,
            rotation_x: newRotationX,
            rotation_y: newRotationY
          }
        };
      });

      updateKeys(updates);
      saveToHistory();
    }
    // Special handling for width changes to prevent collisions
    else if (field === 'width' && typeof value === 'number') {
      const allUpdates: Array<{ id: string; changes: Partial<Key> }> = [];
      
      // First, add the width updates for selected keys
      selectedKeysList.forEach(key => {
        allUpdates.push({
          id: key.id,
          changes: { width: value }
        });
      });
      
      // For each selected key, check if we need to move keys to the right
      selectedKeysList.forEach(selectedKey => {
        const widthDiff = value - selectedKey.width;
        if (widthDiff > 0) {
          // Key is getting wider, need to shift the entire row
          const selectedKeyRow = selectedKey.y;
          const selectedKeyOriginalRight = selectedKey.x + selectedKey.width;
          
          // Find all keys in the same row that are to the right of this key
          const keysToMove = keyboard.keys.filter(key => {
            // Don't move selected keys
            if (selectedKeys.has(key.id)) return false;
            
            // Check if key is in the same row (within 0.1 units tolerance)
            const sameRow = Math.abs(key.y - selectedKeyRow) < 0.1;
            
            // Check if key starts at or after the right edge of the selected key
            const toTheRight = key.x >= selectedKeyOriginalRight - 0.1;
            
            return sameRow && toTheRight;
          });
          
          // Move all keys to the right of the selected key by the width difference
          keysToMove.forEach(key => {
            allUpdates.push({
              id: key.id,
              changes: { x: key.x + widthDiff }
            });
          });
        }
      });
      
      updateKeys(allUpdates);
      saveToHistory();
    } else {
      // Normal update for other fields
      const updates = selectedKeysList.map(key => ({
        id: key.id,
        changes: { [field]: value }
      }));
      updateKeys(updates);
      saveToHistory();
    }
  };

  const handleDecalUpdate = (decal: boolean) => {
    updateKeys(selectedKeysList.map(key => ({
      id: key.id,
      changes: { decal },
    })));
  };

  const handleLegendUpdate = (index: number, value: string) => {
    const updates = selectedKeysList.map(key => {
      const newLabels = [...key.labels];
      newLabels[index] = value;

      const changes: Partial<Key> = { labels: newLabels };

      // Sync centerLegend when editing positions 8 or 9
      // This handles imported KLE layouts where position 9 is stored as centerLegend
      if ((index === 8 || index === 9) && key.centerLegend) {
        if (!value) {
          // Clear centerLegend when clearing the legend
          changes.centerLegend = undefined;
        } else if (index === 8) {
          // Update centerLegend when editing position 8 (the standard center position)
          changes.centerLegend = value;
        }
      }

      return {
        id: key.id,
        changes
      };
    });
    updateKeys(updates);
    saveToHistory();
  };

  const handleIconAdded = (index: number) => {
    // When an icon is added, automatically set text size to 9 for that legend
    const updates = selectedKeysList.map(key => {
      const newSizes = [...(key.textSize || [])];
      newSizes[index] = 9;
      return {
        id: key.id,
        changes: { textSize: newSizes }
      };
    });
    updateKeys(updates);
  };

  const handleMoveLegends = () => {
    const updates = selectedKeysList.map(key => {
      const newLabels = [...key.labels];
      const newTextSize = key.textSize ? [...key.textSize] : [];
      const newTextColor = key.textColor ? [...key.textColor] : [];
      const newLegendRotation = key.legendRotation ? [...key.legendRotation] : [];

      // Find the first legend that exists on this key (excluding the target position)
      let firstLegendIndex = -1;
      for (let i = 0; i < key.labels.length; i++) {
        if (key.labels[i] && i !== legendMoveTo) {
          firstLegendIndex = i;
          break;
        }
      }

      // If no legend was found, return empty changes
      if (firstLegendIndex === -1) {
        return { id: key.id, changes: {} };
      }

      // Move the first legend to the target position
      newLabels[legendMoveTo] = key.labels[firstLegendIndex];

      // Clear all other legend positions
      for (let i = 0; i < newLabels.length; i++) {
        if (i !== legendMoveTo) {
          newLabels[i] = '';
        }
      }

      // Move the text size if it exists
      if (key.textSize && key.textSize[firstLegendIndex] !== undefined) {
        newTextSize[legendMoveTo] = key.textSize[firstLegendIndex];
        // Reset all other positions to default
        for (let i = 0; i < newTextSize.length; i++) {
          if (i !== legendMoveTo) {
            newTextSize[i] = key.default?.size?.[0] || 3;
          }
        }
      }

      // Move the text color if it exists at that specific index
      if (key.textColor && key.textColor[firstLegendIndex] !== undefined && firstLegendIndex > 0) {
        newTextColor[legendMoveTo] = key.textColor[firstLegendIndex];
        // Reset all other positions to default color
        for (let i = 1; i < newTextColor.length; i++) {
          if (i !== legendMoveTo) {
            newTextColor[i] = key.textColor[0] || '#000000';
          }
        }
      }

      // Move the legend rotation if it exists
      if (key.legendRotation && key.legendRotation[firstLegendIndex] !== undefined) {
        newLegendRotation[legendMoveTo] = key.legendRotation[firstLegendIndex];
        // Reset all other positions to 0
        for (let i = 0; i < newLegendRotation.length; i++) {
          if (i !== legendMoveTo) {
            newLegendRotation[i] = 0;
          }
        }
      }

      return {
        id: key.id,
        changes: {
          labels: newLabels,
          textSize: newTextSize.length > 0 ? newTextSize : undefined,
          textColor: newTextColor.length > 0 ? newTextColor : undefined,
          legendRotation: newLegendRotation.length > 0 ? newLegendRotation : undefined,
        }
      };
    });

    updateKeys(updates);
    saveToHistory();
  };


  const getRotationMode = () => {
    if (!firstKey) return 'key-center';
    
    // If rotation center is not set, it's key-center mode
    if (firstKey.rotation_x === undefined || firstKey.rotation_y === undefined) {
      return 'key-center';
    }
    
    // Check if it's at group center
    if (selectedKeysList.length > 1) {
      const bounds = getSelectionBounds(selectedKeysList);
      const groupCenterX = bounds.x + bounds.width / 2;
      const groupCenterY = bounds.y + bounds.height / 2;
      
      if (Math.abs(firstKey.rotation_x - groupCenterX) < 0.01 && 
          Math.abs(firstKey.rotation_y - groupCenterY) < 0.01) {
        return 'group-center';
      }
    }
    
    // Otherwise it's custom
    return 'custom';
  };

  const getSelectionBounds = (keys: Key[]) => {
    if (keys.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
    
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;
    
    keys.forEach(key => {
      minX = Math.min(minX, key.x);
      minY = Math.min(minY, key.y);
      maxX = Math.max(maxX, key.x + key.width);
      maxY = Math.max(maxY, key.y + key.height);
    });
    
    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY
    };
  };

  const handleRotationModeChange = (mode: string) => {
    let updates: { id: string; changes: Partial<Key> }[] = [];

    if (mode === 'key-center') {
      // Clear rotation center to use key center by default
      // When switching to key-center, maintain the visual center position
      updates = selectedKeysList.map(key => {
        // Calculate the VISUAL center position (after rotation around custom point)
        const currentCenterX = key.x + key.width / 2;
        const currentCenterY = key.y + key.height / 2;

        let visualCenterX = currentCenterX;
        let visualCenterY = currentCenterY;

        // If key has custom rotation, calculate where center appears visually
        if (key.rotation_angle && (key.rotation_x !== undefined || key.rotation_y !== undefined)) {
          const rotX = key.rotation_x !== undefined ? key.rotation_x : currentCenterX;
          const rotY = key.rotation_y !== undefined ? key.rotation_y : currentCenterY;

          const angleRad = (key.rotation_angle * Math.PI) / 180;
          const cos = Math.cos(angleRad);
          const sin = Math.sin(angleRad);

          const dx = currentCenterX - rotX;
          const dy = currentCenterY - rotY;

          visualCenterX = rotX + (dx * cos - dy * sin);
          visualCenterY = rotY + (dx * sin + dy * cos);
        }

        // Set new position so key center is at visual center
        const newX = visualCenterX - key.width / 2;
        const newY = visualCenterY - key.height / 2;

        return {
          id: key.id,
          changes: {
            x: newX,
            y: newY,
            rotation_x: undefined,
            rotation_y: undefined
          }
        };
      });
    } else if (mode === 'group-center') {
      // Set rotation center to group center
      const bounds = getSelectionBounds(selectedKeysList);
      const centerX = bounds.x + bounds.width / 2;
      const centerY = bounds.y + bounds.height / 2;

      updates = selectedKeysList.map(key => {
        const newPos = calculateNewPositionForRotationCenter(key, centerX, centerY);

        return {
          id: key.id,
          changes: {
            x: newPos.x,
            y: newPos.y,
            rotation_x: centerX,
            rotation_y: centerY
          }
        };
      });
    } else if (mode === 'custom') {
      // For custom mode, set the rotation point to current key center if not already set
      updates = selectedKeysList.map(key => {
        const customX = key.rotation_x !== undefined ? key.rotation_x : key.x + key.width / 2;
        const customY = key.rotation_y !== undefined ? key.rotation_y : key.y + key.height / 2;
        const newPos = calculateNewPositionForRotationCenter(key, customX, customY);

        return {
          id: key.id,
          changes: {
            x: newPos.x,
            y: newPos.y,
            rotation_x: customX,
            rotation_y: customY
          }
        };
      });
    }

    if (updates.length > 0) {
      updateKeys(updates);
      saveToHistory();
    }
  };

  const handleSetRotationPoint = () => {
    // This triggers a visual mode where user can click to set rotation point
    setIsSettingRotationPoint(true);
  };

  if (isCollapsed) {
    return (
      <div className="properties-panel collapsed">
        <button 
          className="expand-button"
          onClick={onToggleCollapse}
          title="Expand panel"
        >
          <ChevronRight size={20} />
        </button>
      </div>
    );
  }

  return (
    <div className="properties-panel" data-tour="properties-panel">
      <div className="properties-panel-header">
        <h3>Properties</h3>
        {onToggleCollapse && (
          <button 
            className="collapse-button"
            onClick={onToggleCollapse}
            title="Collapse panel"
          >
            <ChevronLeft size={18} />
          </button>
        )}
      </div>
      <div className="properties-search-box">
        <Search size={14} className="properties-search-icon" />
        <input
          type="text"
          className="properties-search-input"
          placeholder="Search properties..."
          title="Search properties (ISO, nub, ghost, font...)"
          aria-label="Search properties"
          data-testid="properties-search"
          value={propertySearch}
          onChange={(e) => setPropertySearch(e.target.value)}
        />
        {propertySearch && (
          <button
            type="button"
            className="properties-search-clear"
            aria-label="Clear property search"
            onClick={() => setPropertySearch('')}
          >
            <X size={13} />
          </button>
        )}
      </div>
      
      {selectedKeysList.length === 0 && (
        <>
      {/* Keyboard Properties */}
      <div className="property-section">
        <div className="section-header" onClick={() => toggleSection('keyboard')}>
          {isSectionOpen('keyboard') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          <span>Layout Info</span>
        </div>
        {isSectionOpen('keyboard') && (
          <div className="section-content">
            <div className="property-row">
              <label>Name</label>
              <input
                type="text"
                value={keyboard?.meta?.name || ''}
                onChange={(e) => updateMetadata({ name: e.target.value })}
                placeholder="Keyboard name"
              />
            </div>
            <div className="property-row">
              <label>Author</label>
              <input
                type="text"
                value={keyboard?.meta?.author || ''}
                onChange={(e) => updateMetadata({ author: e.target.value })}
                placeholder="Author name"
              />
            </div>
            <div className="property-row">
              <label>Notes</label>
              <textarea
                value={keyboard?.meta?.notes || ''}
                onChange={(e) => updateMetadata({ notes: e.target.value })}
                placeholder="Additional notes"
                rows={3}
              />
            </div>
          </div>
        )}
      </div>

      {/* Vial Labels - Only show when Vial mode is enabled */}
      {editorSettings.vialMode && (
        <div className="property-section">
          <div className="section-header" onClick={() => toggleSection('vialLabels')}>
            {expandedSections.vialLabels ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <span>Vial Layout Options</span>
          </div>
          {expandedSections.vialLabels && (
            <div className="section-content">
              <p className="section-hint" style={{ fontSize: '11px', opacity: 0.7, marginBottom: '8px' }}>
                Define layout options for Vial export (e.g., Space: Split/Longbar)
              </p>

              {/* Existing options */}
              {(keyboard?.meta?.vialLabels || []).map((option, optionIndex) => {
                const isCheckbox = option.values.length === 0;
                return (
                  <div key={optionIndex} className="vial-option-group" style={{
                    marginBottom: '12px',
                    padding: '8px',
                    backgroundColor: 'rgba(0,0,0,0.1)',
                    borderRadius: '4px'
                  }}>
                    <div className="property-row" style={{ marginBottom: isCheckbox ? 0 : '6px' }}>
                      <label style={{ fontSize: '11px' }}>
                        Option {optionIndex}
                        {isCheckbox && <span style={{ opacity: 0.6, marginLeft: '4px' }}>(Checkbox)</span>}
                      </label>
                      <div style={{ display: 'flex', gap: '4px', flex: 1 }}>
                        <input
                          type="text"
                          value={option.name}
                          onChange={(e) => {
                            const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                            newLabels[optionIndex] = { ...newLabels[optionIndex], name: e.target.value };
                            updateMetadata({ vialLabels: newLabels });
                          }}
                          placeholder="Option name"
                          style={{ flex: 1 }}
                        />
                        {isCheckbox && (
                          <button
                            className="btn btn-sm"
                            onClick={() => {
                              const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                              newLabels[optionIndex] = { ...newLabels[optionIndex], values: [''] };
                              updateMetadata({ vialLabels: newLabels });
                            }}
                            title="Convert to multi-option"
                            style={{
                              padding: '4px 6px',
                              minWidth: 'auto',
                              fontSize: '10px'
                            }}
                          >
                            + Values
                          </button>
                        )}
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                            newLabels.splice(optionIndex, 1);
                            updateMetadata({ vialLabels: newLabels });
                            saveToHistory();
                          }}
                          title="Remove option"
                          style={{
                            padding: '4px 6px',
                            minWidth: 'auto',
                            backgroundColor: 'rgba(255, 100, 100, 0.2)',
                            color: '#ff6b6b',
                            border: '1px solid rgba(255, 100, 100, 0.3)'
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Values for this option - only show for non-checkbox options */}
                    {!isCheckbox && (
                      <div style={{ marginLeft: '12px' }}>
                        <label style={{ fontSize: '10px', opacity: 0.7 }}>Values:</label>
                        {option.values.map((value, valueIndex) => (
                          <div key={valueIndex} className="property-row" style={{ marginBottom: '4px' }}>
                            <div style={{ display: 'flex', gap: '4px', flex: 1 }}>
                              <input
                                type="text"
                                value={value}
                                onChange={(e) => {
                                  const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                                  const newValues = [...newLabels[optionIndex].values];
                                  newValues[valueIndex] = e.target.value;
                                  newLabels[optionIndex] = { ...newLabels[optionIndex], values: newValues };
                                  updateMetadata({ vialLabels: newLabels });
                                }}
                                placeholder={`Value ${valueIndex}`}
                                style={{ flex: 1 }}
                              />
                              <button
                                className="btn btn-sm"
                                onClick={() => {
                                  const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                                  const newValues = [...newLabels[optionIndex].values];
                                  newValues.splice(valueIndex, 1);
                                  newLabels[optionIndex] = { ...newLabels[optionIndex], values: newValues };
                                  updateMetadata({ vialLabels: newLabels });
                                  saveToHistory();
                                }}
                                title="Remove value"
                                style={{
                                  padding: '2px 4px',
                                  minWidth: 'auto',
                                  backgroundColor: 'rgba(255, 100, 100, 0.15)',
                                  color: '#ff6b6b',
                                  border: '1px solid rgba(255, 100, 100, 0.2)'
                                }}
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                            const newValues = [...newLabels[optionIndex].values, ''];
                            newLabels[optionIndex] = { ...newLabels[optionIndex], values: newValues };
                            updateMetadata({ vialLabels: newLabels });
                          }}
                          style={{ marginTop: '4px', fontSize: '11px' }}
                        >
                          <Plus size={12} /> Add Value
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Add new option button */}
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                  newLabels.push({ name: '', values: [''] });
                  updateMetadata({ vialLabels: newLabels });
                }}
                style={{ width: '100%' }}
              >
                <Plus size={14} /> Add Layout Option
              </button>
            </div>
          )}
        </div>
      )}

        </>
      )}

      {selectedKeysList.length === 0 ? (
        <div className="no-selection" data-testid="no-selection-hint">
          <p>No keys selected</p>
          <p className="hint">Click a key to edit it, Shift/Ctrl-click to multi-select, or drag a box across keys.</p>
        </div>
      ) : (
        <>
          {!firstSelectHintDismissed && (
            <div className="klc-hint-banner" data-testid="first-select-hint">
              <span>
                Tip: Use Arrow keys to move, Ctrl/Cmd + Arrows to resize, scroll below for appearance, or press <strong>?</strong> for shortcuts.
              </span>
              <button
                type="button"
                className="klc-hint-dismiss"
                aria-label="Dismiss tip"
                onClick={() => {
                  dismissHint(HINT_FIRST_SELECT_KEY);
                  setFirstSelectHintDismissed(true);
                }}
              >
                <X size={14} />
              </button>
            </div>
          )}
          <div className="selection-info">
            {selectedKeysList.length} key{selectedKeysList.length > 1 ? 's' : ''} selected
            {isRowLabel && <span className="row-label-indicator"> (Row Label)</span>}
            {isLED && <span className="led-indicator"> (LED Indicator)</span>}
            {isEncoder && <span className="encoder-indicator"> (Rotary Encoder)</span>}
          </div>

          {sectionMatches('legends', 'legends text label tl tc tr ml mc mr bl bc br icon character picker mass move front legends side print font arial trashcons gorton size color rotation style') && (<>
          {/* Legend Properties - Hidden for row labels, LEDs, and encoders */}
          {!isRowLabel && !isLED && !isEncoder && (
          <div className="property-section" data-tour="properties-legends">
            <div className="section-header" onClick={() => toggleSection('legends')}>
              {isSectionOpen('legends') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span>Legends</span>
            </div>
            {isSectionOpen('legends') && firstKey && (
              <div className="section-content" onClick={(e) => {
                // Clear active legend field if clicking outside a legend field
                if ((e.target as HTMLElement).closest('.legend-field') === null) {
                  setActiveLegendField(null);
                }
              }}>
                <div className="legends-controls">
                  <button
                    className="btn btn-sm"
                    onClick={() => setShowCharPicker(true)}
                  >
                    <Type size={14} />
                    <span>Character Picker</span>
                  </button>
                </div>

                {/* Mass Move Legends - Only show when multiple keys are selected */}
                {selectedKeysList.length > 1 && (
                  <div className="mass-move-legends">
                    <div className="mass-move-header">
                      Mass Move Legends ({selectedKeysList.length} keys selected)
                    </div>
                    <p className="hint">
                      Move all existing legends to a single position across all selected keys
                    </p>
                    <div className="property-row">
                      <label>Move All Legends To</label>
                      <select
                        value={legendMoveTo}
                        onChange={(e) => setLegendMoveTo(parseInt(e.target.value))}
                      >
                        <option value={0}>TL (Top Left)</option>
                        <option value={10}>TC (Top Center)</option>
                        <option value={2}>TR (Top Right)</option>
                        <option value={7}>ML (Middle Left)</option>
                        <option value={8}>MC (Middle Center)</option>
                        <option value={9}>MR (Middle Right)</option>
                        <option value={1}>BL (Bottom Left)</option>
                        <option value={11}>BC (Bottom Center)</option>
                        <option value={3}>BR (Bottom Right)</option>
                      </select>
                    </div>
                    <div className="property-row">
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={handleMoveLegends}
                      >
                        Move Legends
                      </button>
                    </div>
                  </div>
                )}


                <div className="legends-grid">
                  {[
                    { index: 0, label: 'TL' },  // Top Left
                    { index: 10, label: 'TC' }, // Top Center  
                    { index: 2, label: 'TR' },  // Top Right
                    { index: 7, label: 'ML' },  // Middle Left
                    { index: 8, label: 'MC' },  // Middle Center
                    { index: 9, label: 'MR' },  // Middle Right
                    { index: 1, label: 'BL' },  // Bottom Left
                    { index: 11, label: 'BC' }, // Bottom Center
                    { index: 3, label: 'BR' },  // Bottom Right
                  ].map(({ index, label }) => {
                    // Special handling for dual legend keys with alignment
                    if (hasDualLegendAlignment(firstKey)) {
                      // For top center (index 10) show the first part of the dual legend
                      if (index === 10) {
                        const [topPart] = getDualLegendParts(firstKey.labels[0]);
                        return (
                          <div 
                            key={index} 
                            className="legend-field"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveLegendField(index);
                            }}
                          >
                            <input
                              type="text"
                              value={topPart}
                              onChange={(e) => {
                                const [, bottomPart] = getDualLegendParts(firstKey.labels[0]);
                                handleLegendUpdate(0, `${e.target.value}\n${bottomPart}`);
                              }}
                              onFocus={() => {
                                setCharPickerTarget(index);
                                setActiveLegendField(index);
                              }}
                              placeholder={label}
                            />
                            {charPickerTarget === index && (
                              <SearchableIconPicker
                                currentValue={topPart}
                                onChange={(value) => {
                                  const [, bottomPart] = getDualLegendParts(firstKey.labels[0]);
                                  handleLegendUpdate(0, `${value}\n${bottomPart}`);
                                }}
                                onIconAdded={() => handleIconAdded(10)}
                              />
                            )}
                            {activeLegendField === index && topPart && (
                              <div className="legend-size-selector">
                                <label>Size:</label>
                                <input
                                  type="number"
                                  value={firstKey.textSize?.[10] || firstKey.default?.size?.[0] || 3}
                                  onChange={(e) => {
                                    const size = parseInt(e.target.value) || 3;
                                    const updates = selectedKeysList.map(key => {
                                      const newSizes = [...(key.textSize || [])];
                                      // Ensure array is long enough
                                      while (newSizes.length <= 10) {
                                        newSizes.push(key.default?.size?.[0] || 3);
                                      }
                                      newSizes[10] = size;
                                      return {
                                        id: key.id,
                                        changes: { textSize: newSizes }
                                      };
                                    });
                                    updateKeys(updates);
                                    saveToHistory();
                                  }}
                                  min="1"
                                  max="9"
                                  step="1"
                                />
                              </div>
                            )}
                          </div>
                        );
                      }
                      // For bottom center (index 11) show the second part of the dual legend
                      else if (index === 11) {
                        const [, bottomPart] = getDualLegendParts(firstKey.labels[0]);
                        return (
                          <div 
                            key={index} 
                            className="legend-field"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveLegendField(index);
                            }}
                          >
                            <input
                              type="text"
                              value={bottomPart}
                              onChange={(e) => {
                                const [topPart] = getDualLegendParts(firstKey.labels[0]);
                                handleLegendUpdate(0, `${topPart}\n${e.target.value}`);
                              }}
                              onFocus={() => {
                                setCharPickerTarget(index);
                                setActiveLegendField(index);
                              }}
                              placeholder={label}
                            />
                            {charPickerTarget === index && (
                              <SearchableIconPicker
                                currentValue={bottomPart}
                                onChange={(value) => {
                                  const [topPart] = getDualLegendParts(firstKey.labels[0]);
                                  handleLegendUpdate(0, `${topPart}\n${value}`);
                                }}
                                onIconAdded={() => handleIconAdded(11)}
                              />
                            )}
                            {activeLegendField === index && bottomPart && (
                              <div className="legend-size-selector">
                                <label>Size:</label>
                                <input
                                  type="number"
                                  value={firstKey.textSize?.[11] || firstKey.default?.size?.[0] || 3}
                                  onChange={(e) => {
                                    const size = parseInt(e.target.value) || 3;
                                    const updates = selectedKeysList.map(key => {
                                      const newSizes = [...(key.textSize || [])];
                                      // Ensure array is long enough
                                      while (newSizes.length <= 11) {
                                        newSizes.push(key.default?.size?.[0] || 3);
                                      }
                                      newSizes[11] = size;
                                      return {
                                        id: key.id,
                                        changes: { textSize: newSizes }
                                      };
                                    });
                                    updateKeys(updates);
                                    saveToHistory();
                                  }}
                                  min="1"
                                  max="9"
                                  step="1"
                                />
                              </div>
                            )}
                          </div>
                        );
                      }
                      // Hide the original position 0 (top left) for dual legend aligned keys
                      else if (index === 0) {
                        return (
                          <div key={index} className="legend-field">
                            <input
                              type="text"
                              value=""
                              disabled
                              placeholder="-"
                              style={{ opacity: 0.5 }}
                            />
                          </div>
                        );
                      }
                    }
                    
                    // Normal rendering for all other cases
                    return (
                    <div 
                      key={index} 
                      className="legend-field"
                      onClick={() => setActiveLegendField(index)}
                    >
                      <input
                        type="text"
                        value={firstKey.labels[index] || ''}
                        onChange={(e) => handleLegendUpdate(index, e.target.value)}
                        onFocus={() => {
                          setCharPickerTarget(index);
                          setActiveLegendField(index);
                        }}
                        placeholder={label}
                      />
                      {charPickerTarget === index && (
                        <>
                          <SearchableIconPicker
                            currentValue={firstKey.labels[index] || ''}
                            onChange={(value) => handleLegendUpdate(index, value)}
                            onIconAdded={() => handleIconAdded(index)}
                          />
                        </>
                      )}
                      {/* Show size selector when this field is active and has content */}
                      {activeLegendField === index && firstKey.labels[index] && (
                        <div className="legend-size-selector">
                          <label>Size:</label>
                          <input
                            type="number"
                            value={firstKey.textSize?.[index] || firstKey.default?.size?.[0] || 3}
                            onChange={(e) => {
                              const size = parseInt(e.target.value) || 3;
                              const updates = selectedKeysList.map(key => {
                                const newSizes = [...(key.textSize || [])];
                                // Ensure array is long enough
                                while (newSizes.length <= index) {
                                  newSizes.push(key.default?.size?.[0] || 3);
                                }
                                newSizes[index] = size;
                                return {
                                  id: key.id,
                                  changes: { textSize: newSizes }
                                };
                              });
                              updateKeys(updates);
                              saveToHistory();
                            }}
                            min="1"
                            max="9"
                            step="1"
                          />
                        </div>
                      )}
                    </div>
                  );
                  })}
                </div>
                <div className="legend-help">
                  <p className="help-text">
                    Select a legend field to add icons from the dropdown
                  </p>
                <div className="property-subsection-divider" />
                <div className="property-row">
                  <label>Front Legends</label>
                  <div className="legends-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    <input
                      type="text"
                      value={firstKey.frontLegends?.[0] || ''}
                      onChange={(e) => {
                        const newFrontLegends = [...(firstKey.frontLegends || ['', '', ''])];
                        newFrontLegends[0] = e.target.value;
                        handleKeyUpdate('frontLegends', newFrontLegends);
                      }}
                      placeholder="Left"
                      style={{ textAlign: 'left' }}
                    />
                    <input
                      type="text"
                      value={firstKey.frontLegends?.[1] || ''}
                      onChange={(e) => {
                        const newFrontLegends = [...(firstKey.frontLegends || ['', '', ''])];
                        newFrontLegends[1] = e.target.value;
                        handleKeyUpdate('frontLegends', newFrontLegends);
                      }}
                      placeholder="Center"
                      style={{ textAlign: 'center' }}
                    />
                    <input
                      type="text"
                      value={firstKey.frontLegends?.[2] || ''}
                      onChange={(e) => {
                        const newFrontLegends = [...(firstKey.frontLegends || ['', '', ''])];
                        newFrontLegends[2] = e.target.value;
                        handleKeyUpdate('frontLegends', newFrontLegends);
                      }}
                      placeholder="Right"
                      style={{ textAlign: 'right' }}
                    />
                  </div>
                </div>
                <div className="property-subsection-divider" />
                {/* Font selection */}
                <div className="property-row">
                  <label>Font</label>
                  <select
                    value={firstKey.font || ''}
                    onChange={(e) => handleKeyUpdate('font', e.target.value)}
                  >
                    {AVAILABLE_FONTS.map(font => (
                      <option key={font.value} value={font.value}>
                        {font.label}
                      </option>
                    ))}
                  </select>
                </div>
                
                {/* Default text size */}
                <div className="property-row">
                  <label>Default Size</label>
                  <input
                    type="number"
                    value={firstKey.default?.size?.[0] || 3}
                    onChange={(e) => {
                      const size = parseInt(e.target.value);
                      const updates = selectedKeysList.map(key => ({
                        id: key.id,
                        changes: { 
                          default: {
                            ...key.default,
                            size: [size]
                          }
                        }
                      }));
                      updateKeys(updates);
                      saveToHistory();
                    }}
                    min="1"
                    max="9"
                    title="Default text size (1-9)"
                  />
                </div>
                
                {/* Default text color with color picker */}
                <div className="property-row">
                  <label>Default Color</label>
                  <ColorPicker
                    value={firstKey.textColor?.[0] || '#000000'}
                    onChange={(color) => {
                      const updates = selectedKeysList.map(key => ({
                        id: key.id,
                        changes: { 
                          textColor: [color]
                        }
                      }));
                      updateKeys(updates);
                      saveToHistory();
                    }}
                  />
                </div>
                
                {/* Legend rotation */}
                <div className="property-row">
                  <label>Legend Rotation</label>
                  <p className="hint">Set rotation angle for each legend position (in degrees)</p>
                </div>
                
                {/* Show rotation inputs for each legend that has text */}
                {firstKey.labels.map((label, index) => {
                  if (!label) return null;
                  const positionMap: { [key: number]: string } = {
                    0: 'TL', 10: 'TC', 2: 'TR',
                    7: 'ML', 8: 'MC', 9: 'MR',
                    1: 'BL', 11: 'BC', 3: 'BR',
                    4: 'FL', 5: 'FC', 6: 'FR'
                  };
                  
                  return (
                    <div key={index} className="property-row-dual">
                      <div className="property-field">
                        <label>{positionMap[index] || `Pos ${index}`}: {label.substring(0, 10)}{label.length > 10 ? '...' : ''}</label>
                        <input
                          type="number"
                          value={firstKey.legendRotation?.[index] || 0}
                          onChange={(e) => {
                            const rotation = parseFloat(e.target.value) || 0;
                            const updates = selectedKeysList.map(key => {
                              const newRotation = [...(key.legendRotation || [])];
                              // Ensure array is long enough
                              while (newRotation.length <= index) {
                                newRotation.push(0);
                              }
                              newRotation[index] = rotation;
                              return {
                                id: key.id,
                                changes: { legendRotation: newRotation }
                              };
                            });
                            updateKeys(updates);
                            saveToHistory();
                          }}
                          step="15"
                          placeholder="0"
                        />
                      </div>
                    </div>
                  );
                })}
                </div>
              </div>
            )}
          </div>
          )}

          </>)}

          {sectionMatches('size', 'size shape width height change shape iso enter bae big ass stepped caps encoder led secondary rectangle x2 y2 width2 height2 special keys advanced') && (<>
          {/* Size Properties - Hidden for row labels, LEDs, and encoders */}
          {!isRowLabel && !isLED && !isEncoder && (
          <div className="property-section" data-tour="properties-size">
            <div className="section-header" onClick={() => toggleSection('size')}>
              {isSectionOpen('size') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span>Size &amp; Shape</span>
            </div>
            {isSectionOpen('size') && firstKey && (
              <div className="section-content">
                <div className="property-row-dual">
                  <div className="property-field">
                    <label>Width</label>
                    <input
                      type="number"
                      value={firstKey.width}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value !== '') {
                          handleKeyUpdate('width', parseFloat(value));
                        }
                      }}
                      onBlur={(e) => {
                        const value = e.target.value;
                        if (value === '' || parseFloat(value) <= 0) {
                          alert('Width must be greater than 0. Reverting to previous value.');
                          e.target.value = firstKey.width.toString();
                        }
                      }}
                      step="0.25"
                      min="0.25"
                    />
                  </div>
                  <div className="property-field">
                    <label>Height</label>
                    <input
                      type="number"
                      value={firstKey.height}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value !== '') {
                          handleKeyUpdate('height', parseFloat(value));
                        }
                      }}
                      onBlur={(e) => {
                        const value = e.target.value;
                        if (value === '' || parseFloat(value) <= 0) {
                          alert('Height must be greater than 0. Reverting to previous value.');
                          e.target.value = firstKey.height.toString();
                        }
                      }}
                      step="0.25"
                      min="0.25"
                    />
                  </div>
                </div>
                                <div className="property-row" data-testid="change-shape-row">
                  <label htmlFor="change-shape-select">Change Shape</label>
                  <select
                    id="change-shape-select"
                    data-testid="change-shape-select"
                    defaultValue=""
                    onChange={(e) => {
                      const name = e.target.value;
                      if (!name) return;
                      handleChangeShape(name);
                      e.target.value = '';
                    }}
                  >
                    <option value="">Apply a key shape template…</option>
                    {Object.entries(KEY_TEMPLATES).map(([cat, templates]) => (
                      <optgroup key={cat} label={cat}>
                        {templates.map((t) => (
                          <option key={t.name} value={t.name}>
                            {t.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <p className="property-field-hint">
                    Converts selected key(s) to ISO Enter, Stepped Caps, BAE, encoder, etc. while keeping position &amp; legends.
                  </p>
                </div>
                {/* Advanced Size Options - Special Keys */}
                <div className="property-subsection" style={{ marginTop: '12px' }}>
                  <div 
                    className="subsection-header" 
                    onClick={() => toggleSection('sizeAdvanced')}
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '4px', 
                      cursor: 'pointer',
                      padding: '4px 0',
                      userSelect: 'none'
                    }}
                  >
                    {isSectionOpen('sizeAdvanced') ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <span style={{ fontSize: '12px', color: '#888' }}>Advanced (Special Keys)</span>
                  </div>
                  {isSectionOpen('sizeAdvanced') && (
                    <>
                      <div className="property-row">
                        <p className="hint" style={{ fontSize: '11px', marginBottom: '8px' }}>
                          Create custom special keys like ISO Enter or Big Ass Enter by defining a secondary rectangle.
                        </p>
                      </div>
                      <div className="property-row-dual">
                        <div className="property-field">
                          <label>X2 Offset</label>
                          <input
                            type="number"
                            value={firstKey.x2 || 0}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (value !== '') {
                                handleKeyUpdate('x2', parseFloat(value));
                              }
                            }}
                            step="0.25"
                          />
                        </div>
                        <div className="property-field">
                          <label>Y2 Offset</label>
                          <input
                            type="number"
                            value={firstKey.y2 || 0}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (value !== '') {
                                handleKeyUpdate('y2', parseFloat(value));
                              }
                            }}
                            step="0.25"
                          />
                        </div>
                      </div>
                      <div className="property-row-dual">
                        <div className="property-field">
                          <label>Width2</label>
                          <input
                            type="number"
                            value={firstKey.width2 || 0}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (value !== '') {
                                handleKeyUpdate('width2', parseFloat(value));
                              }
                            }}
                            step="0.25"
                          />
                        </div>
                        <div className="property-field">
                          <label>Height2</label>
                          <input
                            type="number"
                            value={firstKey.height2 || 0}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (value !== '') {
                                handleKeyUpdate('height2', parseFloat(value));
                              }
                            }}
                            step="0.25"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
          )}

          </>)}

          {sectionMatches('position', 'position x y coordinates move location') && (<>
          {/* Position Properties */}
          <div className="property-section">
            <div className="section-header" onClick={() => toggleSection('position')}>
              {isSectionOpen('position') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span>Position</span>
            </div>
            {isSectionOpen('position') && firstKey && (
              <div className="section-content">
                <div className="property-row-dual">
                  <div className="property-field">
                    <label>X</label>
                    <input
                      type="number"
                      value={localX}
                      onChange={(e) => {
                        const value = e.target.value;
                        setLocalX(value);
                        if (value !== '' && !isNaN(parseFloat(value))) {
                          handleKeyUpdate('x', parseFloat(value));
                        }
                      }}
                      onBlur={(e) => {
                        const value = e.target.value;
                        if (value === '' || isNaN(parseFloat(value))) {
                          alert('X position must be a valid number.');
                          setLocalX(firstKey.x.toString());
                        }
                      }}
                      step="0.25"
                    />
                  </div>
                  <div className="property-field">
                    <label>Y</label>
                    <input
                      type="number"
                      value={localY}
                      onChange={(e) => {
                        const value = e.target.value;
                        setLocalY(value);
                        if (value !== '' && !isNaN(parseFloat(value))) {
                          handleKeyUpdate('y', parseFloat(value));
                        }
                      }}
                      onBlur={(e) => {
                        const value = e.target.value;
                        if (value === '' || isNaN(parseFloat(value))) {
                          alert('Y position must be a valid number.');
                          setLocalY(firstKey.y.toString());
                        }
                      }}
                      step="0.25"
                    />
                  </div>
                </div>
                {/* Rotation properties moved to dedicated section */}
              </div>
            )}
          </div>

          </>)}

          {sectionMatches('rotation', 'rotation angle degrees center pivot custom point visual split ergo') && (<>
          {/* Rotation Properties - Hidden for row labels, LEDs, and encoders */}
          {!isRowLabel && !isLED && !isEncoder && (
          <div className="property-section" data-tour="properties-rotation">
            <div className="section-header" onClick={() => setIsRotationSectionExpanded(!isRotationSectionExpanded)}>
              {isRotationSectionExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span>Rotation</span>
            </div>
            {(Boolean(normalizedSearch) || isRotationSectionExpanded) && firstKey && (
              <div className="section-content">
                <div className="property-row">
                  <label>Angle (degrees)</label>
                  <input
                    type="number"
                    value={firstKey.rotation_angle || 0}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value !== '') {
                        handleKeyUpdate('rotation_angle', parseFloat(value));
                      }
                    }}
                    step="15"
                    min="-180"
                    max="180"
                  />
                </div>
                
                <div className="property-row">
                  <label>Rotation Center</label>
                  <select
                    value={getRotationMode()}
                    onChange={(e) => handleRotationModeChange(e.target.value)}
                  >
                    <option value="key-center">Key Center</option>
                    {selectedKeysList.length > 1 && (
                      <option value="group-center">Selection Center</option>
                    )}
                    <option value="custom">Custom Point</option>
                  </select>
                </div>
                
                {getRotationMode() === 'custom' && (
                  <div className="property-row-dual">
                    <div className="property-field">
                      <label>Center X</label>
                      <input
                        type="number"
                        value={firstKey.rotation_x !== undefined ? firstKey.rotation_x : ''}
                        placeholder={(firstKey.x + firstKey.width / 2).toFixed(2)}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === '') {
                            // Allow clearing to 0
                            handleKeyUpdate('rotation_x', 0);
                          } else {
                            const numValue = parseFloat(value);
                            if (!isNaN(numValue)) {
                              handleKeyUpdate('rotation_x', numValue);
                            }
                          }
                        }}
                        step="0.25"
                      />
                    </div>
                    <div className="property-field">
                      <label>Center Y</label>
                      <input
                        type="number"
                        value={firstKey.rotation_y !== undefined ? firstKey.rotation_y : ''}
                        placeholder={(firstKey.y + firstKey.height / 2).toFixed(2)}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === '') {
                            // Allow clearing to 0
                            handleKeyUpdate('rotation_y', 0);
                          } else {
                            const numValue = parseFloat(value);
                            if (!isNaN(numValue)) {
                              handleKeyUpdate('rotation_y', numValue);
                            }
                          }
                        }}
                        step="0.25"
                      />
                    </div>
                  </div>
                )}
                
                <div className="property-row">
                  <button 
                    className="btn btn-sm btn-secondary"
                    onClick={() => handleSetRotationPoint()}
                  >
                    Set Rotation Point Visually
                  </button>
                </div>
                
                {firstKey.rotation_angle !== undefined && firstKey.rotation_angle !== 0 && (
                  <div className="property-row">
                    <button 
                      className="btn btn-sm btn-danger"
                      onClick={() => {
                        const updates = selectedKeysList.map(key => ({
                          id: key.id,
                          changes: { 
                            rotation_angle: undefined,
                            rotation_x: undefined,
                            rotation_y: undefined
                          }
                        }));
                        updateKeys(updates);
                        saveToHistory();
                      }}
                    >
                      Clear Rotation
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          )}

          </>)}

          {sectionMatches('appearance', 'appearance color keycap gmk abs pbt diagonal split direction profile dcs dsa sa oem chicklet flat xda ma krk row position') && (<>
          {/* Appearance Properties - Hidden for row labels, shown for LEDs for color */}
          {!isRowLabel && (
          <div className="property-section" data-tour="properties-appearance">
            <div className="section-header" onClick={() => toggleSection('appearance')}>
              {isSectionOpen('appearance') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span>Appearance</span>
            </div>
            {isSectionOpen('appearance') && firstKey && (
              <div className="section-content">
                <ColorPicker
                  value={firstKey.color || '#f9f9f9'}
                  onChange={(color) => handleKeyUpdate('color', color)}
                />
                {selectedKeysList.every(key => !key.decal && key.profile !== 'LED' && key.profile !== 'ENCODER') && (
                  <>
                    <div className="property-row checkbox-row">
                      <label>
                        <input
                          type="checkbox"
                          ref={input => { if (input) input.indeterminate = selectedKeysList.some(key => !!key.diagonalColor) && !selectedKeysList.every(key => !!key.diagonalColor); }}
                          checked={selectedKeysList.every(key => !!key.diagonalColor)}
                          aria-checked={selectedKeysList.some(key => !!key.diagonalColor) && !selectedKeysList.every(key => !!key.diagonalColor) ? 'mixed' : selectedKeysList.every(key => !!key.diagonalColor)}
                          onChange={(event) => {
                            updateKeys(selectedKeysList.map(key => ({
                              id: key.id,
                              changes: { diagonalColor: event.target.checked ? (key.diagonalColor || '#808080') : undefined },
                            })));
                          }}
                        />
                        Diagonal color
                      </label>
                    </div>
                    {selectedKeysList.some(key => !!key.diagonalColor) && (
                      <fieldset style={{ border: 0, padding: 0, minWidth: 0 }}>
                        <legend>Second color</legend>
                        <ColorPicker
                          value={firstKey.diagonalColor || '#808080'}
                          onChange={color => updateKeys(selectedKeysList.map(key => ({ id: key.id, changes: { diagonalColor: color } })))}
                        />
                        <div className="property-row">
                          <label htmlFor="diagonal-direction">Split direction</label>
                          <select id="diagonal-direction" value={firstKey.diagonalDirection || '/'}
                            onChange={event => updateKeys(selectedKeysList.map(key => ({ id: key.id, changes: { diagonalDirection: event.target.value as Key['diagonalDirection'] } })))}>
                            <option value="/">/ — rising</option>
                            <option value={'\\'}>\ — falling</option>
                          </select>
                        </div>
                      </fieldset>
                    )}
                  </>
                )}
                <div className="property-row">
                  <label>{editorSettings.krkMode ? 'Row Position' : 'Profile'}</label>
                  {editorSettings.krkMode ? (
                    <input
                      type="text"
                      value={firstKey.rowPosition || ''}
                      onChange={(e) => handleKeyUpdate('rowPosition', e.target.value)}
                      placeholder="e.g., K1, K2, K3..."
                    />
                  ) : (
                    <select
                      value={firstKey.profile || 'DCS'}
                      onChange={(e) => handleKeyUpdate('profile', e.target.value as KeyProfile)}
                    >
                      {PROFILES.map(profile => (
                        <option key={profile} value={profile}>{profile}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}
          </div>
          )}
          </>)}

          {sectionMatches('keyType', 'key type stepped center stepped homing nub scoop bar ghost key decal unpopulated plate skip') && (<>
          {/* Key Type Properties */}
          {!isRowLabel && !isLED && !isEncoder && (
          <div className="property-section" data-tour="properties-key-type">
            <div className="section-header" onClick={() => toggleSection('keyType')}>
              {isSectionOpen('keyType') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span>Key Type</span>
            </div>
            {isSectionOpen('keyType') && firstKey && (
              <div className="section-content">
                <div className="property-row checkbox-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={firstKey.stepped || false}
                      onChange={(e) => handleKeyUpdate('stepped', e.target.checked)}
                    />
                    Stepped
                  </label>
                </div>
                <div className="property-row checkbox-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={firstKey.steppedCenter || false}
                      onChange={(e) => handleKeyUpdate('steppedCenter', e.target.checked)}
                    />
                    Center Stepped
                  </label>
                </div>
                <div className="property-row">
                  <label>Homing Nub</label>
                  <select 
                    value={(() => {
                      if (!firstKey.nub) return 'none';
                      const frontLegend = firstKey.frontLegends?.[1]?.toLowerCase();
                      if (frontLegend === 'bar') return 'bar';
                      if (frontLegend === 'scoop') return 'scoop';
                      return 'none';
                    })()}
                    onChange={(e) => {
                      const value = e.target.value;
                      const updates = selectedKeysList.map(key => {
                        if (value === 'none') {
                          // Clear center front legend
                          const newFrontLegends = [...(key.frontLegends || ['', '', ''])];
                          newFrontLegends[1] = '';
                          return {
                            id: key.id,
                            changes: { nub: false, frontLegends: newFrontLegends }
                          };
                        } else {
                          // Set center front legend based on selection
                          const newFrontLegends = [...(key.frontLegends || ['', '', ''])];
                          newFrontLegends[1] = value === 'scoop' ? 'Scoop' : 'Bar';
                          return {
                            id: key.id,
                            changes: { nub: true, frontLegends: newFrontLegends }
                          };
                        }
                      });
                      updateKeys(updates);
                      saveToHistory();
                    }}
                  >
                    <option value="none">None</option>
                    <option value="scoop">Scoop</option>
                    <option value="bar">Bar</option>
                  </select>
                </div>
                <div className="property-row checkbox-row checkbox-row-described">
                  <label>
                    <input
                      type="checkbox"
                      checked={firstKey.ghost || false}
                      aria-describedby="ghost-key-description"
                      onChange={(e) => handleKeyUpdate('ghost', e.target.checked)}
                    />
                    Ghost Key
                  </label>
                  <p id="ghost-key-description" className="property-field-hint">Unpopulated/optional switch slot; skipped by Plate Generator.</p>
                </div>
                <div className="property-row checkbox-row checkbox-row-described">
                  <label>
                    <input
                      type="checkbox"
                      checked={firstKey.decal || false}
                      aria-describedby="decal-key-description"
                      onChange={(e) => handleDecalUpdate(e.target.checked)}
                    />
                    Decal
                  </label>
                  <p id="decal-key-description" className="property-field-hint">Non-switch label or graphic; skipped by Plate Generator.</p>
                </div>
              </div>
            )}
          </div>
          )}
          </>)}

          {sectionMatches('rowLabel', 'row label shape convex concave') && (<>
          {/* Row Label Properties - Only shown for row labels */}
          {isRowLabel && (
          <div className="property-section">
            <div className="section-header" onClick={() => toggleSection('rowLabel')}>
              {isSectionOpen('rowLabel') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span>Row Label</span>
            </div>
            {isSectionOpen('rowLabel') && firstKey && (
              <div className="section-content">
                <div className="property-row">
                  <label>Shape</label>
                  <select
                    value={firstKey.rowLabelShape || ''}
                    onChange={(e) => handleKeyUpdate('rowLabelShape', e.target.value || undefined)}
                  >
                    <option value="">None</option>
                    <option value="convex">Convex</option>
                    <option value="concave">Concave</option>
                  </select>
                </div>
              </div>
            )}
          </div>
          )}

          </>)}

          {sectionMatches('keyboard', 'layout info keyboard name author notes metadata') && (
            <>
      {/* Keyboard Properties */}
      <div className="property-section">
        <div className="section-header" onClick={() => toggleSection('keyboard')}>
          {isSectionOpen('keyboard') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          <span>Layout Info</span>
        </div>
        {isSectionOpen('keyboard') && (
          <div className="section-content">
            <div className="property-row">
              <label>Name</label>
              <input
                type="text"
                value={keyboard?.meta?.name || ''}
                onChange={(e) => updateMetadata({ name: e.target.value })}
                placeholder="Keyboard name"
              />
            </div>
            <div className="property-row">
              <label>Author</label>
              <input
                type="text"
                value={keyboard?.meta?.author || ''}
                onChange={(e) => updateMetadata({ author: e.target.value })}
                placeholder="Author name"
              />
            </div>
            <div className="property-row">
              <label>Notes</label>
              <textarea
                value={keyboard?.meta?.notes || ''}
                onChange={(e) => updateMetadata({ notes: e.target.value })}
                placeholder="Additional notes"
                rows={3}
              />
            </div>
          </div>
        )}
      </div>

      {/* Vial Labels - Only show when Vial mode is enabled */}
      {editorSettings.vialMode && (
        <div className="property-section">
          <div className="section-header" onClick={() => toggleSection('vialLabels')}>
            {expandedSections.vialLabels ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <span>Vial Layout Options</span>
          </div>
          {expandedSections.vialLabels && (
            <div className="section-content">
              <p className="section-hint" style={{ fontSize: '11px', opacity: 0.7, marginBottom: '8px' }}>
                Define layout options for Vial export (e.g., Space: Split/Longbar)
              </p>

              {/* Existing options */}
              {(keyboard?.meta?.vialLabels || []).map((option, optionIndex) => {
                const isCheckbox = option.values.length === 0;
                return (
                  <div key={optionIndex} className="vial-option-group" style={{
                    marginBottom: '12px',
                    padding: '8px',
                    backgroundColor: 'rgba(0,0,0,0.1)',
                    borderRadius: '4px'
                  }}>
                    <div className="property-row" style={{ marginBottom: isCheckbox ? 0 : '6px' }}>
                      <label style={{ fontSize: '11px' }}>
                        Option {optionIndex}
                        {isCheckbox && <span style={{ opacity: 0.6, marginLeft: '4px' }}>(Checkbox)</span>}
                      </label>
                      <div style={{ display: 'flex', gap: '4px', flex: 1 }}>
                        <input
                          type="text"
                          value={option.name}
                          onChange={(e) => {
                            const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                            newLabels[optionIndex] = { ...newLabels[optionIndex], name: e.target.value };
                            updateMetadata({ vialLabels: newLabels });
                          }}
                          placeholder="Option name"
                          style={{ flex: 1 }}
                        />
                        {isCheckbox && (
                          <button
                            className="btn btn-sm"
                            onClick={() => {
                              const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                              newLabels[optionIndex] = { ...newLabels[optionIndex], values: [''] };
                              updateMetadata({ vialLabels: newLabels });
                            }}
                            title="Convert to multi-option"
                            style={{
                              padding: '4px 6px',
                              minWidth: 'auto',
                              fontSize: '10px'
                            }}
                          >
                            + Values
                          </button>
                        )}
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                            newLabels.splice(optionIndex, 1);
                            updateMetadata({ vialLabels: newLabels });
                            saveToHistory();
                          }}
                          title="Remove option"
                          style={{
                            padding: '4px 6px',
                            minWidth: 'auto',
                            backgroundColor: 'rgba(255, 100, 100, 0.2)',
                            color: '#ff6b6b',
                            border: '1px solid rgba(255, 100, 100, 0.3)'
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Values for this option - only show for non-checkbox options */}
                    {!isCheckbox && (
                      <div style={{ marginLeft: '12px' }}>
                        <label style={{ fontSize: '10px', opacity: 0.7 }}>Values:</label>
                        {option.values.map((value, valueIndex) => (
                          <div key={valueIndex} className="property-row" style={{ marginBottom: '4px' }}>
                            <div style={{ display: 'flex', gap: '4px', flex: 1 }}>
                              <input
                                type="text"
                                value={value}
                                onChange={(e) => {
                                  const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                                  const newValues = [...newLabels[optionIndex].values];
                                  newValues[valueIndex] = e.target.value;
                                  newLabels[optionIndex] = { ...newLabels[optionIndex], values: newValues };
                                  updateMetadata({ vialLabels: newLabels });
                                }}
                                placeholder={`Value ${valueIndex}`}
                                style={{ flex: 1 }}
                              />
                              <button
                                className="btn btn-sm"
                                onClick={() => {
                                  const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                                  const newValues = [...newLabels[optionIndex].values];
                                  newValues.splice(valueIndex, 1);
                                  newLabels[optionIndex] = { ...newLabels[optionIndex], values: newValues };
                                  updateMetadata({ vialLabels: newLabels });
                                  saveToHistory();
                                }}
                                title="Remove value"
                                style={{
                                  padding: '2px 4px',
                                  minWidth: 'auto',
                                  backgroundColor: 'rgba(255, 100, 100, 0.15)',
                                  color: '#ff6b6b',
                                  border: '1px solid rgba(255, 100, 100, 0.2)'
                                }}
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                            const newValues = [...newLabels[optionIndex].values, ''];
                            newLabels[optionIndex] = { ...newLabels[optionIndex], values: newValues };
                            updateMetadata({ vialLabels: newLabels });
                          }}
                          style={{ marginTop: '4px', fontSize: '11px' }}
                        >
                          <Plus size={12} /> Add Value
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Add new option button */}
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  const newLabels = [...(keyboard?.meta?.vialLabels || [])];
                  newLabels.push({ name: '', values: [''] });
                  updateMetadata({ vialLabels: newLabels });
                }}
                style={{ width: '100%' }}
              >
                <Plus size={14} /> Add Layout Option
              </button>
            </div>
          )}
        </div>
      )}

            </>
          )}
        </>
      )}

      
      {showCharPicker && (
        <CharacterPicker
          onSelect={(char) => {
            if (charPickerTarget !== null) {
              handleLegendUpdate(charPickerTarget, firstKey?.labels[charPickerTarget] + char);
            }
          }}
          onClose={() => setShowCharPicker(false)}
        />
      )}
    </div>
  );
};

export default PropertiesPanel;
