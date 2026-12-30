import React, { useEffect, useState, useCallback } from 'react';
import { X, Download, RotateCcw, Loader2, AlertTriangle } from 'lucide-react';
import { saveAs } from 'file-saver';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import {
  DEFAULT_PLATE_SETTINGS,
  type PlateBuildResult,
  type PlateSettings,
  type StabilizerCutoutType,
  type SwitchCutoutType,
} from '../utils/plate/types';
import { STABILIZER_OPTIONS, SWITCH_CUTOUT_OPTIONS } from '../utils/plate/dimensions';
import { loadPlateSettings, savePlateSettings } from '../utils/plate/settingsStorage';

interface PlateGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PlateGeneratorModal: React.FC<PlateGeneratorModalProps> = ({ isOpen, onClose }) => {
  const keyboard = useKeyboardStore((state) => state.keyboard);
  const [settings, setSettings] = useState<PlateSettings>(() => loadPlateSettings());
  const [result, setResult] = useState<PlateBuildResult | null>(null);
  const [isBuilding, setIsBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateSettings = useCallback((patch: Partial<PlateSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      savePlateSettings(next);
      return next;
    });
  }, []);

  const handleReset = () => {
    const defaults = { ...DEFAULT_PLATE_SETTINGS };
    setSettings(defaults);
    savePlateSettings(defaults);
  };

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsBuilding(true);
    setError(null);

    const timer = window.setTimeout(() => {
      void import('../utils/plate/plateBuilder')
        .then(({ buildPlate }) => buildPlate(keyboard.keys, settings))
        .then((built) => {
          if (!cancelled) {
            setResult(built);
            setIsBuilding(false);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : 'Failed to generate plate geometry.');
            setIsBuilding(false);
          }
        });
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, keyboard.keys, settings]);

  if (!isOpen) return null;

  const baseFilename = (keyboard.meta.name || 'keyboard')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'keyboard';

  const handleDownloadSVG = () => {
    if (!result || result.stats.keyCount === 0) return;
    const blob = new Blob([result.svgDownload], { type: 'image/svg+xml;charset=utf-8' });
    saveAs(blob, `${baseFilename}_plate.svg`);
  };

  const handleDownloadDXF = () => {
    if (!result || result.stats.keyCount === 0) return;
    const blob = new Blob([result.dxfContent], { type: 'application/dxf;charset=utf-8' });
    saveAs(blob, `${baseFilename}_plate.dxf`);
  };

  const numValue = (e: React.ChangeEvent<HTMLInputElement>, fallback: number): number => {
    const parsed = parseFloat(e.target.value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  return (
    <div className="modal-overlay" onClick={onClose} data-testid="plate-generator-modal">
      <div className="modal-content plate-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Plate Generator (mm)</h2>
          <button className="close-btn" onClick={onClose} aria-label="Close plate generator">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body plate-modal-body">
          <div className="plate-settings-col">
            <div className="plate-field">
              <label htmlFor="plate-switch-type">Switch Cutout</label>
              <select
                id="plate-switch-type"
                data-testid="plate-switch-type"
                value={settings.switchCutoutType}
                onChange={(e) => updateSettings({ switchCutoutType: e.target.value as SwitchCutoutType })}
              >
                {SWITCH_CUTOUT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {settings.switchCutoutType === 'custom' && (
              <div className="plate-field-row">
                <div className="plate-field">
                  <label htmlFor="plate-custom-sw-w">Width (mm)</label>
                  <input
                    id="plate-custom-sw-w"
                    type="number"
                    step="0.1"
                    min="1"
                    max="50"
                    value={settings.customSwitchWidth}
                    onChange={(e) => updateSettings({ customSwitchWidth: numValue(e, 14) })}
                  />
                </div>
                <div className="plate-field">
                  <label htmlFor="plate-custom-sw-h">Height (mm)</label>
                  <input
                    id="plate-custom-sw-h"
                    type="number"
                    step="0.1"
                    min="1"
                    max="50"
                    value={settings.customSwitchHeight}
                    onChange={(e) => updateSettings({ customSwitchHeight: numValue(e, 14) })}
                  />
                </div>
              </div>
            )}

            <div className="plate-field">
              <label htmlFor="plate-stab-type">Stabilizers</label>
              <select
                id="plate-stab-type"
                data-testid="plate-stab-type"
                value={settings.stabilizerType}
                onChange={(e) => updateSettings({ stabilizerType: e.target.value as StabilizerCutoutType })}
              >
                {STABILIZER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {settings.stabilizerType === 'custom' && (
              <div className="plate-field-row">
                <div className="plate-field">
                  <label htmlFor="plate-custom-st-w">Stab W (mm)</label>
                  <input
                    id="plate-custom-st-w"
                    type="number"
                    step="0.1"
                    min="1"
                    max="30"
                    value={settings.customStabWidth}
                    onChange={(e) => updateSettings({ customStabWidth: numValue(e, 7) })}
                  />
                </div>
                <div className="plate-field">
                  <label htmlFor="plate-custom-st-h">Stab H (mm)</label>
                  <input
                    id="plate-custom-st-h"
                    type="number"
                    step="0.1"
                    min="1"
                    max="30"
                    value={settings.customStabHeight}
                    onChange={(e) => updateSettings({ customStabHeight: numValue(e, 15) })}
                  />
                </div>
                <div className="plate-field">
                  <label htmlFor="plate-custom-st-y">Y Offset</label>
                  <input
                    id="plate-custom-st-y"
                    type="number"
                    step="0.1"
                    min="-15"
                    max="15"
                    value={settings.customStabOffsetY}
                    onChange={(e) => updateSettings({ customStabOffsetY: numValue(e, -1.5) })}
                  />
                </div>
              </div>
            )}

            <div className="plate-field-row">
              <div className="plate-field">
                <label htmlFor="plate-kerf" title="Total kerf compensation (half applied per side)">
                  Kerf (mm)
                </label>
                <input
                  id="plate-kerf"
                  data-testid="plate-kerf"
                  type="number"
                  step="0.05"
                  min="-2"
                  max="2"
                  value={settings.kerf}
                  onChange={(e) => updateSettings({ kerf: numValue(e, 0) })}
                />
              </div>
              <div className="plate-field">
                <label htmlFor="plate-fillet">Switch Fillet (mm)</label>
                <input
                  id="plate-fillet"
                  data-testid="plate-fillet"
                  type="number"
                  step="0.1"
                  min="0"
                  max="7"
                  value={settings.filletRadius}
                  onChange={(e) => updateSettings({ filletRadius: numValue(e, 0.5) })}
                />
              </div>
              <div className="plate-field">
                <label htmlFor="plate-stab-fillet">Stab Fillet (mm)</label>
                <input
                  id="plate-stab-fillet"
                  type="number"
                  step="0.1"
                  min="0"
                  max="5"
                  value={settings.stabilizerFilletRadius}
                  onChange={(e) => updateSettings({ stabilizerFilletRadius: numValue(e, 0.5) })}
                />
              </div>
            </div>

            <div className="plate-field-row">
              <div className="plate-field">
                <label htmlFor="plate-spacing-x">H Spacing (mm)</label>
                <input
                  id="plate-spacing-x"
                  data-testid="plate-spacing-x"
                  type="number"
                  step="0.05"
                  min="5"
                  max="50"
                  value={settings.horizontalSpacing}
                  onChange={(e) => updateSettings({ horizontalSpacing: numValue(e, 19.05) })}
                />
              </div>
              <div className="plate-field">
                <label htmlFor="plate-spacing-y">V Spacing (mm)</label>
                <input
                  id="plate-spacing-y"
                  data-testid="plate-spacing-y"
                  type="number"
                  step="0.05"
                  min="5"
                  max="50"
                  value={settings.verticalSpacing}
                  onChange={(e) => updateSettings({ verticalSpacing: numValue(e, 19.05) })}
                />
              </div>
            </div>

            <label className="plate-checkbox-row">
              <input
                type="checkbox"
                data-testid="plate-merge-overlaps"
                checked={settings.mergeOverlaps}
                onChange={(e) => updateSettings({ mergeOverlaps: e.target.checked })}
              />
              <span>Merge overlapping cutouts</span>
            </label>

            <button type="button" className="btn-secondary plate-reset-btn" onClick={handleReset}>
              <RotateCcw size={14} />
              <span>Reset Settings</span>
            </button>
          </div>

          <div className="plate-preview-col">
            <div className="plate-preview-stage" data-testid="plate-preview-stage">
              {isBuilding && (
                <div className="plate-preview-status">
                  <Loader2 size={22} className="spin-icon" />
                  <span>Generating plate geometry…</span>
                </div>
              )}
              {!isBuilding && error && (
                <div className="plate-preview-error">
                  <AlertTriangle size={20} />
                  <span>{error}</span>
                </div>
              )}
              {!isBuilding && !error && result && result.stats.keyCount > 0 && (
                <div
                  className="plate-svg-container"
                  data-testid="plate-svg-preview"
                  dangerouslySetInnerHTML={{ __html: result.svgPreview }}
                />
              )}
              {!isBuilding && !error && result && result.stats.keyCount === 0 && (
                <div className="plate-preview-status">
                  <span>No switch cutouts to generate.</span>
                </div>
              )}
            </div>

            {result && (
              <div className="plate-stats-bar" data-testid="plate-stats">
                <span><strong>{result.stats.keyCount}</strong> cutouts</span>
                <span><strong>{result.stats.stabilizerCount}</strong> stabilizers</span>
                {result.stats.skippedCount > 0 && (
                  <span><strong>{result.stats.skippedCount}</strong> decal/ghost skipped</span>
                )}
                <span>
                  <strong>{result.stats.widthMm.toFixed(1)} × {result.stats.heightMm.toFixed(1)} mm</strong>
                </span>
              </div>
            )}

            {result && result.warnings.length > 0 && (
              <div className="plate-warnings">
                {result.warnings.map((w, i) => (
                  <div key={i} className="plate-warning-item">
                    <AlertTriangle size={14} />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer plate-modal-footer">
          <div className="plate-footer-note">
            Exports in millimetres (1:1 scale). Settings saved locally.
          </div>
          <div className="plate-footer-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Close
            </button>
            <button
              type="button"
              className="btn-primary"
              data-testid="plate-download-svg"
              disabled={isBuilding || !result || result.stats.keyCount === 0}
              onClick={handleDownloadSVG}
            >
              <Download size={15} />
              <span>Download SVG</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              data-testid="plate-download-dxf"
              disabled={isBuilding || !result || result.stats.keyCount === 0}
              onClick={handleDownloadDXF}
            >
              <Download size={15} />
              <span>Download DXF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PlateGeneratorModal;
