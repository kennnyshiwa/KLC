import { useRef, useState, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import { Camera, Code, LayoutGrid, Maximize, Minus, Plus } from 'lucide-react';
import KeyboardCanvas, { KeyboardCanvasRef } from './KeyboardCanvasUltraFast';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import { dispatchEditorAction } from './tour/tourStorage';
import KeyContextMenu from './KeyContextMenu';
import type { Key } from '../types';

const DEFAULT_UNIT_SIZE = 54;
const MIN_UNIT_SIZE = 20;
const MAX_UNIT_SIZE = 108;
const ZOOM_STEP = 6;
const CANVAS_PADDING_LEFT = 40;
const CANVAS_PADDING_TOP = 40;

function hitTestKey(keys: Key[], unitX: number, unitY: number): Key | null {
  for (let i = keys.length - 1; i >= 0; i--) {
    const k = keys[i];
    let lx = unitX;
    let ly = unitY;
    if (k.rotation_angle) {
      const rx = k.rotation_x ?? k.x + k.width / 2;
      const ry = k.rotation_y ?? k.y + k.height / 2;
      const rad = (-k.rotation_angle * Math.PI) / 180;
      const dx = unitX - rx;
      const dy = unitY - ry;
      lx = rx + dx * Math.cos(rad) - dy * Math.sin(rad);
      ly = ry + dx * Math.sin(rad) + dy * Math.cos(rad);
    }
    if (lx >= k.x && lx <= k.x + k.width && ly >= k.y && ly <= k.y + k.height) {
      return k;
    }
    if (k.width2 !== undefined && k.height2 !== undefined) {
      const x2 = k.x + (k.x2 ?? 0);
      const y2 = k.y + (k.y2 ?? 0);
      if (lx >= x2 && lx <= x2 + k.width2 && ly >= y2 && ly <= y2 + k.height2) {
        return k;
      }
    }
  }
  return null;
}

const CanvasContainer = forwardRef<KeyboardCanvasRef>((_, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<KeyboardCanvasRef>(null);
  const [containerDimensions, setContainerDimensions] = useState({ width: 800, height: 600 });
  const [canvasDimensions, setCanvasDimensions] = useState({ width: 800, height: 600 });
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const mobileFittedRef = useRef(false);

  const keyboard = useKeyboardStore((state) => state.keyboard);
  const editorSettings = useKeyboardStore((state) => state.editorSettings);
  const updateEditorSettings = useKeyboardStore((state) => state.updateEditorSettings);

  useImperativeHandle(ref, () => ({
    getStage: () => canvasRef.current?.getStage() || null,
  }));

  const calculateKeyboardBounds = useCallback(() => {
    if (keyboard.keys.length === 0) {
      return { minX: 0, minY: 0, maxX: 20, maxY: 10 };
    }

    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;

    keyboard.keys.forEach((key) => {
      if (key.rotation_angle) {
        const centerX = key.rotation_x || 0;
        const centerY = key.rotation_y || 0;
        const dist = Math.sqrt(
          Math.pow(key.x + key.width - centerX, 2) +
            Math.pow(key.y + key.height - centerY, 2)
        );
        minX = Math.min(minX, centerX - dist);
        minY = Math.min(minY, centerY - dist);
        maxX = Math.max(maxX, centerX + dist);
        maxY = Math.max(maxY, centerY + dist);
      } else {
        minX = Math.min(minX, key.x);
        minY = Math.min(minY, key.y);
        maxX = Math.max(maxX, key.x + key.width);
        maxY = Math.max(maxY, key.y + key.height);

        if (key.y2 !== undefined && key.height2 !== undefined) {
          const y2 = key.y2 || 0;
          const height2 = key.height2 || 0;
          minY = Math.min(minY, key.y + y2);
          maxY = Math.max(maxY, key.y + y2 + height2);
        }
        if (key.x2 !== undefined && key.width2 !== undefined) {
          const x2 = key.x2 || 0;
          const width2 = key.width2 || 0;
          minX = Math.min(minX, key.x + x2);
          maxX = Math.max(maxX, key.x + x2 + width2);
        }
      }
    });

    return { minX, minY, maxX, maxY };
  }, [keyboard.keys]);

  const fitToWindow = useCallback(() => {
    const el = containerRef.current;
    if (!el || keyboard.keys.length === 0) {
      updateEditorSettings({ unitSize: DEFAULT_UNIT_SIZE });
      return;
    }
    const bounds = calculateKeyboardBounds();
    const spanX = Math.max(1, bounds.maxX - bounds.minX);
    const spanY = Math.max(1, bounds.maxY - bounds.minY);
    const availW = Math.max(160, el.clientWidth - CANVAS_PADDING_LEFT * 2 - 16);
    const availH = Math.max(160, el.clientHeight - CANVAS_PADDING_TOP * 2 - 48);
    const fitted = Math.floor(Math.min(availW / spanX, availH / spanY));
    const clamped = Math.max(MIN_UNIT_SIZE, Math.min(DEFAULT_UNIT_SIZE, fitted));
    updateEditorSettings({ unitSize: clamped });
    el.scrollTo({ left: 0, top: 0 });
  }, [calculateKeyboardBounds, keyboard.keys.length, updateEditorSettings]);

  const zoomIn = useCallback(() => {
    const cur = useKeyboardStore.getState().editorSettings.unitSize;
    updateEditorSettings({ unitSize: Math.min(MAX_UNIT_SIZE, cur + ZOOM_STEP) });
  }, [updateEditorSettings]);

  const zoomOut = useCallback(() => {
    const cur = useKeyboardStore.getState().editorSettings.unitSize;
    updateEditorSettings({ unitSize: Math.max(MIN_UNIT_SIZE, cur - ZOOM_STEP) });
  }, [updateEditorSettings]);

  // Wire global zoom & context-menu actions
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { action?: string; x?: number; y?: number } | undefined;
      if (detail?.action === 'zoom-in') zoomIn();
      else if (detail?.action === 'zoom-out') zoomOut();
      else if (detail?.action === 'zoom-fit') fitToWindow();
      else if (detail?.action === 'open-key-context-menu') {
        if (useKeyboardStore.getState().selectedKeys.size > 0) {
          setContextMenu({ x: detail.x ?? window.innerWidth / 2 - 100, y: detail.y ?? 160 });
        }
      }
    };
    window.addEventListener('klc:editor-action', handler);
    return () => window.removeEventListener('klc:editor-action', handler);
  }, [zoomIn, zoomOut, fitToWindow]);

  // Auto-fit once on phone viewports so the full keyboard is visible
  useEffect(() => {
    if (
      !mobileFittedRef.current &&
      window.innerWidth <= 768 &&
      keyboard.keys.length > 0 &&
      containerDimensions.width > 100
    ) {
      mobileFittedRef.current = true;
      fitToWindow();
    }
  }, [keyboard.keys.length, containerDimensions.width, fitToWindow]);

  useEffect(() => {
    const updateContainerDimensions = () => {
      if (containerRef.current) {
        setContainerDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };

    updateContainerDimensions();
    window.addEventListener('resize', updateContainerDimensions);

    const resizeObserver = new ResizeObserver(updateContainerDimensions);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', updateContainerDimensions);
      resizeObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    const bounds = calculateKeyboardBounds();
    const unitSize = editorSettings.unitSize;
    const padding = 4;

    const requiredWidth = (bounds.maxX - bounds.minX + padding * 2) * unitSize;
    const requiredHeight = (bounds.maxY - bounds.minY + padding * 2) * unitSize;

    setCanvasDimensions({
      width: Math.max(containerDimensions.width, requiredWidth),
      height: Math.max(containerDimensions.height, requiredHeight),
    });
  }, [calculateKeyboardBounds, editorSettings.unitSize, containerDimensions]);

  const openContextAtClientPoint = useCallback((clientX: number, clientY: number) => {
    const canvas = containerRef.current?.querySelector('canvas');
    if (!canvas) return false;
    const rect = canvas.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    const st = useKeyboardStore.getState();
    const unitSize = st.editorSettings.unitSize;
    const unitX = (cx - CANVAS_PADDING_LEFT) / unitSize;
    const unitY = (cy - CANVAS_PADDING_TOP) / unitSize;
    const hit = hitTestKey(st.keyboard.keys, unitX, unitY);
    if (!hit) return false;
    if (!st.selectedKeys.has(hit.id)) {
      useKeyboardStore.setState({ selectedKeys: new Set([hit.id]) });
    }
    setContextMenu({ x: clientX, y: clientY });
    return true;
  }, []);

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    if (openContextAtClientPoint(e.clientX, e.clientY)) {
      e.preventDefault();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      if (touchStartRef.current) {
        openContextAtClientPoint(touchStartRef.current.x, touchStartRef.current.y);
      }
    }, 500);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || !longPressTimerRef.current || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dist = Math.hypot(t.clientX - touchStartRef.current.x, t.clientY - touchStartRef.current.y);
    if (dist > 10) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const zoomPercent = Math.round((editorSettings.unitSize / DEFAULT_UNIT_SIZE) * 100);

  return (
    <div
      ref={containerRef}
      data-tour="canvas"
      onContextMenu={handleContextMenu}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={clearLongPress}
      onTouchCancel={clearLongPress}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'auto',
        position: 'relative',
      }}
    >
      <div
        style={{
          width: canvasDimensions.width,
          height: canvasDimensions.height,
          position: 'relative',
        }}
      >
        <KeyboardCanvas
          ref={canvasRef}
          width={canvasDimensions.width}
          height={canvasDimensions.height}
        />
      </div>

      {keyboard.keys.length > 0 && (
        <div className="klc-zoom-controls" data-testid="canvas-zoom-controls" aria-label="Canvas zoom controls">
          <button type="button" onClick={zoomOut} title="Zoom Out (-)" aria-label="Zoom Out">
            <Minus size={14} />
          </button>
          <span className="klc-zoom-pct" data-testid="canvas-zoom-pct">{zoomPercent}%</span>
          <button type="button" onClick={zoomIn} title="Zoom In (+)" aria-label="Zoom In">
            <Plus size={14} />
          </button>
          <button type="button" onClick={fitToWindow} title="Fit to Window (0)" aria-label="Fit to Window">
            <Maximize size={13} />
            <span>Fit</span>
          </button>
        </div>
      )}

      {keyboard.keys.length === 0 && (
        <div className="klc-empty-canvas-hint" data-testid="empty-layout-hint">
          <h3>Start your layout</h3>
          <p>Add your first key, load a standard preset, paste KLE JSON, or scan a keyboard photo.</p>
          <div className="klc-empty-canvas-actions">
            <button
              type="button"
              className="klc-empty-btn klc-empty-btn-primary"
              onClick={() => dispatchEditorAction('open-add-key')}
            >
              <Plus size={15} />
              Add Key
            </button>
            <button
              type="button"
              className="klc-empty-btn"
              onClick={() => dispatchEditorAction('open-presets')}
            >
              <LayoutGrid size={15} />
              Choose a Preset
            </button>
            <button
              type="button"
              className="klc-empty-btn"
              onClick={() => dispatchEditorAction('open-raw-data')}
            >
              <Code size={15} />
              Paste KLE Data
            </button>
            <button
              type="button"
              className="klc-empty-btn"
              onClick={() => dispatchEditorAction('open-photo-import')}
            >
              <Camera size={15} />
              Import from Photo
            </button>
          </div>
        </div>
      )}

      {contextMenu && (
        <KeyContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
});

CanvasContainer.displayName = 'CanvasContainer';

export default CanvasContainer;
