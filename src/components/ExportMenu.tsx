import React, { useEffect, useRef, useState } from 'react';
import { FileDown, Image, FileText, Layers, ChevronDown } from 'lucide-react';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import { exportAsPNG, exportAsSVG } from '../utils/exportUtils';
import type { KeyboardCanvasStage } from './KeyboardCanvasUltraFast';
import PlateGeneratorModal from './PlateGeneratorModal';

interface ExportMenuProps {
  getStage: () => KeyboardCanvasStage | null;
}

const ExportMenu: React.FC<ExportMenuProps> = ({ getStage }) => {
  const [showMenu, setShowMenu] = useState(false);
  const [showPlateModal, setShowPlateModal] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboardStore((state) => state.keyboard);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    if (showMenu) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  useEffect(() => {
    const handler = (e: Event) => {
      const action = (e as CustomEvent).detail?.action as string | undefined;
      if (action === 'export-png') {
        const stage = getStage();
        if (stage) void exportAsPNG(stage, useKeyboardStore.getState().keyboard);
      } else if (action === 'export-svg') {
        const stage = getStage();
        if (stage) exportAsSVG(stage, useKeyboardStore.getState().keyboard);
      }
    };
    window.addEventListener('klc:editor-action', handler);
    return () => window.removeEventListener('klc:editor-action', handler);
  }, [getStage]);

  const handleExportPNG = () => {
    const stage = getStage();
    if (stage) void exportAsPNG(stage, keyboard);
    setShowMenu(false);
  };

  const handleExportSVG = () => {
    const stage = getStage();
    if (stage) exportAsSVG(stage, keyboard);
    setShowMenu(false);
  };

  const handleOpenPlate = () => {
    setShowPlateModal(true);
    setShowMenu(false);
  };

  return (
    <div className="export-menu-container" ref={menuRef} data-tour="export-menu">
      <button
        className="toolbar-btn toolbar-btn-with-text"
        onClick={() => setShowMenu(!showMenu)}
        title="Export PNG, SVG, or Switch Plate"
        aria-label="Export"
        aria-expanded={showMenu}
      >
        <FileDown size={16} />
        <span>Export</span>
        <ChevronDown size={12} />
      </button>

      {showMenu && (
        <div className="export-menu">
          <button onClick={handleExportPNG} className="export-menu-item">
            <Image size={16} />
            <span>Export as PNG</span>
          </button>
          <button onClick={handleExportSVG} className="export-menu-item">
            <FileText size={16} />
            <span>Export as SVG</span>
          </button>
          <button onClick={handleOpenPlate} className="export-menu-item" data-testid="export-menu-plate-btn">
            <Layers size={16} />
            <span>Generate Plate (SVG / DXF)...</span>
          </button>
        </div>
      )}

      <PlateGeneratorModal
        isOpen={showPlateModal}
        onClose={() => setShowPlateModal(false)}
      />
    </div>
  );
};

export default ExportMenu;
