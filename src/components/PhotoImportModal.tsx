import React, { useEffect, useRef, useState, useCallback } from 'react';
import { X, Upload, Loader2, AlertTriangle, RefreshCw, Sparkles, CheckSquare, Square } from 'lucide-react';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import {
  FULL_IMAGE_QUAD,
  type DetectedKey,
  type PhotoDetectMode,
  type PhotoDetectionResult,
  type QuadCorners,
} from '../utils/photoImport/types';
import type { OpenCV } from '../utils/photoImport/opencvLoader';

interface PhotoImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CORNER_LABELS = ['TL', 'TR', 'BR', 'BL'] as const;

const PhotoImportModal: React.FC<PhotoImportModalProps> = ({ isOpen, onClose }) => {
  const keyboard = useKeyboardStore((state) => state.keyboard);
  const setKeyboard = useKeyboardStore((state) => state.setKeyboard);
  const clearSelection = useKeyboardStore((state) => state.clearSelection);
  const saveToHistory = useKeyboardStore((state) => state.saveToHistory);
  const setCurrentLayoutId = useKeyboardStore((state) => state.setCurrentLayoutId);

  const [cvInstance, setCvInstance] = useState<OpenCV | null>(null);
  const [cvLoading, setCvLoading] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);

  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [processedCanvas, setProcessedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [fileName, setFileName] = useState<string>('');

  const [usePerspective, setUsePerspective] = useState(false);
  const [corners, setCorners] = useState<QuadCorners>(FULL_IMAGE_QUAD);
  const [draggingCorner, setDraggingCorner] = useState<number | null>(null);

  const [mode, setMode] = useState<PhotoDetectMode>('auto');
  const [sensitivity, setSensitivity] = useState<number>(5);
  const [detecting, setDetecting] = useState(false);
  const [detection, setDetection] = useState<PhotoDetectionResult | null>(null);
  const [detectedKeys, setDetectedKeys] = useState<DetectedKey[]>([]);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');

  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cornerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initOpenCV = useCallback(() => {
    setCvLoading(true);
    setCvError(null);
    void import('../utils/photoImport/opencvLoader')
      .then(({ loadOpenCV }) => loadOpenCV())
      .then((cv) => {
        setCvInstance(cv);
        setCvLoading(false);
      })
      .catch((err: unknown) => {
        setCvError(
          err instanceof Error
            ? err.message
            : 'Could not load OpenCV. Please try again later.',
        );
        setCvLoading(false);
      });
  }, []);

  useEffect(() => {
    if (isOpen && !cvInstance && !cvLoading && !cvError) {
      initOpenCV();
    }
  }, [isOpen, cvInstance, cvLoading, cvError, initOpenCV]);

  const runDetection = useCallback(
    async (
      cv: OpenCV,
      src: HTMLCanvasElement,
      applyPerspective: boolean,
      quad: QuadCorners,
      detectMode: PhotoDetectMode,
      sens: number,
    ) => {
      setDetecting(true);
      try {
        const { warpPerspectiveCanvas, detectKeysFromCanvas } = await import(
          '../utils/photoImport/detector'
        );
        const working = applyPerspective ? warpPerspectiveCanvas(cv, src, quad) : src;
        setProcessedCanvas(working);
        const res = detectKeysFromCanvas(cv, working, { mode: detectMode, sensitivity: sens });
        setDetection(res);
        setDetectedKeys(res.keys);
      } catch (err) {
        setCvError(err instanceof Error ? err.message : 'Detection failed on this image.');
      } finally {
        setDetecting(false);
      }
    },
    [],
  );

  // Re-run detection when source image or settings change
  useEffect(() => {
    if (!isOpen || !cvInstance || !sourceCanvas) return;
    const timer = window.setTimeout(() => {
      void runDetection(cvInstance, sourceCanvas, usePerspective, corners, mode, sensitivity);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen, cvInstance, sourceCanvas, usePerspective, corners, mode, sensitivity, runDetection]);

  // Draw perspective corner editor canvas
  useEffect(() => {
    const canvas = cornerCanvasRef.current;
    if (!canvas || !sourceCanvas || !usePerspective) return;
    canvas.width = sourceCanvas.width;
    canvas.height = sourceCanvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(sourceCanvas, 0, 0);
    const pts = corners.map((p) => ({ x: p.x * canvas.width, y: p.y * canvas.height }));

    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = Math.max(2, canvas.width / 300);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();

    const radius = Math.max(8, canvas.width / 70);
    pts.forEach((p, idx) => {
      ctx.fillStyle = draggingCorner === idx ? '#f59e0b' : '#2563eb';
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(10, Math.round(radius * 0.9))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(CORNER_LABELS[idx], p.x, p.y);
    });
  }, [sourceCanvas, usePerspective, corners, draggingCorner]);

  // Draw detection overlay canvas
  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas || !processedCanvas) return;
    canvas.width = processedCanvas.width;
    canvas.height = processedCanvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(processedCanvas, 0, 0);

    const lineW = Math.max(2, Math.round(processedCanvas.width / 400));
    const fontSize = Math.max(10, Math.round(processedCanvas.width / 75));
    ctx.font = `bold ${fontSize}px sans-serif`;

    detectedKeys.forEach((k, idx) => {
      ctx.save();
      if (k.included) {
        ctx.strokeStyle = '#22c55e';
        ctx.fillStyle = 'rgba(34, 197, 94, 0.18)';
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = '#ef4444';
        ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
        ctx.setLineDash([5, 4]);
      }
      ctx.lineWidth = lineW;
      ctx.fillRect(k.bbox.x, k.bbox.y, k.bbox.width, k.bbox.height);
      ctx.strokeRect(k.bbox.x, k.bbox.y, k.bbox.width, k.bbox.height);

      ctx.setLineDash([]);
      ctx.fillStyle = k.included ? '#15803d' : '#b91c1c';
      const label = `${idx + 1}`;
      ctx.fillText(label, k.bbox.x + 3, k.bbox.y + fontSize + 1);
      ctx.restore();
    });
  }, [processedCanvas, detectedKeys]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !cvInstance) return;
    setFileName(file.name);
    setCvError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== 'string') return;
      const img = new Image();
      img.onload = async () => {
        try {
          const { imageToWorkingCanvas, autoDetectQuad } = await import(
            '../utils/photoImport/detector'
          );
          const workCanvas = imageToWorkingCanvas(img);
          const quadResult = autoDetectQuad(cvInstance, workCanvas);
          setCorners(quadResult.corners);
          setUsePerspective(false);
          setSourceCanvas(workCanvas);
        } catch (err) {
          setCvError(err instanceof Error ? err.message : 'Failed to process image.');
        }
      };
      img.onerror = () => {
        setCvError('Could not decode the selected image file.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleAutoDetectCorners = async () => {
    if (!cvInstance || !sourceCanvas) return;
    const { autoDetectQuad } = await import('../utils/photoImport/detector');
    const res = autoDetectQuad(cvInstance, sourceCanvas);
    setCorners(res.corners);
    setUsePerspective(true);
  };

  const handleCornerPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = cornerCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    let nearest = -1;
    let bestDist = 0.08;
    corners.forEach((p, idx) => {
      const d = Math.hypot(p.x - nx, p.y - ny);
      if (d < bestDist) {
        bestDist = d;
        nearest = idx;
      }
    });
    if (nearest >= 0) {
      setDraggingCorner(nearest);
      canvas.setPointerCapture(e.pointerId);
    }
  };

  const handleCornerPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingCorner === null) return;
    const canvas = cornerCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    setCorners((prev) => {
      const next = prev.map((p) => ({ ...p })) as QuadCorners;
      next[draggingCorner] = { x: nx, y: ny };
      return next;
    });
  };

  const handleCornerPointerUp = () => {
    setDraggingCorner(null);
  };

  const handleOverlayClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas || detectedKeys.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;

    // Toggle the smallest matching box under cursor
    let hitIdx = -1;
    let bestArea = Infinity;
    detectedKeys.forEach((k, idx) => {
      if (
        px >= k.bbox.x &&
        px <= k.bbox.x + k.bbox.width &&
        py >= k.bbox.y &&
        py <= k.bbox.y + k.bbox.height
      ) {
        const area = k.bbox.width * k.bbox.height;
        if (area < bestArea) {
          bestArea = area;
          hitIdx = idx;
        }
      }
    });

    if (hitIdx >= 0) {
      setDetectedKeys((prev) =>
        prev.map((k, idx) => (idx === hitIdx ? { ...k, included: !k.included } : k)),
      );
    }
  };

  const handleConfirmImport = async () => {
    const includedCount = detectedKeys.filter((k) => k.included).length;
    if (includedCount === 0) return;

    const { detectedKeysToKlcKeys } = await import('../utils/photoImport/detector');

    if (importMode === 'append' && keyboard.keys.length > 0) {
      const maxY = Math.max(...keyboard.keys.map((k) => k.y + k.height));
      const newKeys = detectedKeysToKlcKeys(detectedKeys, Math.ceil(maxY) + 1);
      setKeyboard({
        ...keyboard,
        keys: [...keyboard.keys, ...newKeys],
      });
    } else {
      const newKeys = detectedKeysToKlcKeys(detectedKeys, 0);
      setKeyboard({
        meta: {
          name: fileName ? `Photo Import (${fileName.replace(/\.[^.]+$/, '')})` : 'Photo Import',
        },
        keys: newKeys,
      });
      setCurrentLayoutId(null);
    }

    clearSelection();
    saveToHistory();
    onClose();
  };

  if (!isOpen) return null;

  const includedCount = detectedKeys.filter((k) => k.included).length;

  return (
    <div className="modal-overlay" onClick={onClose} data-testid="photo-import-modal">
      <div className="modal-content photo-import-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="photo-modal-title">
            <Sparkles size={18} />
            <h2>Import Layout from Photo</h2>
            <span className="experimental-badge">Experimental</span>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Close photo import">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body photo-import-body">
          {cvLoading && (
            <div className="photo-status-box" data-testid="opencv-loading">
              <Loader2 size={24} className="spin-icon" />
              <div>
                <strong>Loading OpenCV engine…</strong>
                <p>Downloading the on-demand computer vision module (~3.7 MB). Only loaded when you use this tool.</p>
              </div>
            </div>
          )}

          {cvError && (
            <div className="photo-error-box" data-testid="opencv-error">
              <AlertTriangle size={20} />
              <div className="photo-error-text">
                <strong>OpenCV Error:</strong> {cvError}
              </div>
              {!cvInstance && (
                <button type="button" className="btn-secondary" onClick={initOpenCV}>
                  <RefreshCw size={14} />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {cvInstance && (
            <>
              <div className="photo-controls-bar">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  data-testid="photo-file-input"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>{fileName ? 'Choose Another Photo' : 'Upload Keyboard / Plate Photo'}</span>
                </button>

                <div className="photo-control-group">
                  <label htmlFor="photo-detect-mode">Mode</label>
                  <select
                    id="photo-detect-mode"
                    data-testid="photo-detect-mode"
                    value={mode}
                    onChange={(e) => setMode(e.target.value as PhotoDetectMode)}
                  >
                    <option value="auto">Auto</option>
                    <option value="keyboard">Keyboard Photo</option>
                    <option value="plate">Plate Cutouts</option>
                  </select>
                </div>

                <div className="photo-control-group">
                  <label htmlFor="photo-sensitivity">Sensitivity ({sensitivity})</label>
                  <input
                    id="photo-sensitivity"
                    type="range"
                    min="1"
                    max="10"
                    value={sensitivity}
                    onChange={(e) => setSensitivity(parseInt(e.target.value, 10))}
                  />
                </div>

                <label className="plate-checkbox-row">
                  <input
                    type="checkbox"
                    checked={usePerspective}
                    disabled={!sourceCanvas}
                    onChange={(e) => setUsePerspective(e.target.checked)}
                  />
                  <span>Perspective warp</span>
                </label>

                {sourceCanvas && usePerspective && (
                  <>
                    <button type="button" className="btn-secondary" onClick={handleAutoDetectCorners}>
                      Auto Corners
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setCorners(FULL_IMAGE_QUAD.map((p) => ({ ...p })) as QuadCorners)}
                    >
                      Reset
                    </button>
                  </>
                )}
              </div>

              {!sourceCanvas && (
                <div className="photo-drop-hint">
                  <Upload size={32} />
                  <p>Upload a clean top-down photo of a keyboard or switch plate.</p>
                  <p className="photo-hint-sub">
                    Works best with high contrast and minimal glare. You can review and toggle detected keys before importing.
                  </p>
                </div>
              )}

              {sourceCanvas && (
                <div className="photo-workspace">
                  {usePerspective && (
                    <div className="photo-pane">
                      <div className="photo-pane-label">Drag 4 corners to straighten</div>
                      <canvas
                        ref={cornerCanvasRef}
                        className="photo-canvas photo-corner-canvas"
                        onPointerDown={handleCornerPointerDown}
                        onPointerMove={handleCornerPointerMove}
                        onPointerUp={handleCornerPointerUp}
                      />
                    </div>
                  )}

                  <div className="photo-pane">
                    <div className="photo-pane-header">
                      <span className="photo-pane-label">
                        Detected Keys — click any box to toggle
                        {detecting ? ' (detecting…)' : ''}
                      </span>
                      {detectedKeys.length > 0 && (
                        <div className="photo-bulk-btns">
                          <button
                            type="button"
                            className="btn-link"
                            onClick={() =>
                              setDetectedKeys((prev) => prev.map((k) => ({ ...k, included: true })))
                            }
                          >
                            <CheckSquare size={13} /> All
                          </button>
                          <button
                            type="button"
                            className="btn-link"
                            onClick={() =>
                              setDetectedKeys((prev) => prev.map((k) => ({ ...k, included: false })))
                            }
                          >
                            <Square size={13} /> None
                          </button>
                        </div>
                      )}
                    </div>
                    <canvas
                      ref={overlayCanvasRef}
                      data-testid="photo-overlay-canvas"
                      className="photo-canvas photo-overlay-canvas"
                      onClick={handleOverlayClick}
                    />
                  </div>
                </div>
              )}

              {detection && (
                <div className="plate-stats-bar" data-testid="photo-detect-stats">
                  <span>
                    <strong>{includedCount}</strong> / {detectedKeys.length} keys selected
                  </span>
                  <span>
                    Mode: <strong>{detection.inferredMode}</strong>
                  </span>
                  <span>
                    Est. 1u pitch: <strong>{detection.estimatedUnitPx}px</strong>
                  </span>
                  <span>Snapped to 0.25u</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer photo-modal-footer">
          <div className="photo-import-mode">
            <label>
              <input
                type="radio"
                name="photo-import-mode"
                checked={importMode === 'replace'}
                onChange={() => setImportMode('replace')}
              />
              <span>Replace current layout</span>
            </label>
            <label>
              <input
                type="radio"
                name="photo-import-mode"
                checked={importMode === 'append'}
                onChange={() => setImportMode('append')}
              />
              <span>Add to current layout</span>
            </label>
          </div>
          <div className="plate-footer-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              data-testid="photo-confirm-import"
              disabled={includedCount === 0 || detecting}
              onClick={handleConfirmImport}
            >
              Import {includedCount} {includedCount === 1 ? 'Key' : 'Keys'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PhotoImportModal;
