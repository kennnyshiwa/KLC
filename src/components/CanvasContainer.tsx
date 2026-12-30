import { useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Camera, Code, LayoutGrid, Plus } from 'lucide-react';
import KeyboardCanvas, { KeyboardCanvasRef } from './KeyboardCanvasUltraFast';
import { useKeyboardStore } from '../store/keyboardStoreOptimized';
import { dispatchEditorAction } from './tour/tourStorage';

const CanvasContainer = forwardRef<KeyboardCanvasRef>((_, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<KeyboardCanvasRef>(null);
  const [containerDimensions, setContainerDimensions] = useState({ width: 800, height: 600 });
  const [canvasDimensions, setCanvasDimensions] = useState({ width: 800, height: 600 });

  const keyboard = useKeyboardStore((state) => state.keyboard);
  const editorSettings = useKeyboardStore((state) => state.editorSettings);

  useImperativeHandle(ref, () => ({
    getStage: () => canvasRef.current?.getStage() || null,
  }));

  // Calculate the bounds of the keyboard layout
  const calculateKeyboardBounds = () => {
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
  };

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
  }, [keyboard.keys, editorSettings.unitSize, containerDimensions]);

  return (
    <div
      ref={containerRef}
      data-tour="canvas"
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
    </div>
  );
});

CanvasContainer.displayName = 'CanvasContainer';

export default CanvasContainer;
