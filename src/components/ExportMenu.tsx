import React, { useState } from 'react';
import { FileDown, Image, FileText, Layers } from 'lucide-react';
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
  const keyboard = useKeyboardStore((state) => state.keyboard);
  
  const handleExportPNG = () => {
    const stage = getStage();
    if (stage) {
      void exportAsPNG(stage, keyboard);
    }
    setShowMenu(false);
  };
  
  const handleExportSVG = () => {
    const stage = getStage();
    if (stage) {
      exportAsSVG(stage, keyboard);
    }
    setShowMenu(false);
  };

  const handleOpenPlate = () => {
    setShowPlateModal(true);
    setShowMenu(false);
  };
  
  return (
    <div className="export-menu-container" data-tour="export-menu">
      <button 
        className="toolbar-btn"
        onClick={() => setShowMenu(!showMenu)}
        title="Export"
      >
        <FileDown size={18} />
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
