import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useKeyboardStore } from '../../store/keyboardStoreOptimized';
import { TOUR_STEPS, type TourPlacement } from './tourSteps';
import {
  hasSeenTour,
  markTourSeen,
  setTourOpen,
  type TourId,
} from './tourStorage';

interface EditorTourProps {
  isPropertiesPanelCollapsed: boolean;
  setPropertiesPanelCollapsed: (collapsed: boolean) => void;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PADDING = 8;
const CARD_WIDTH = 360;
const GAP = 12;
const CARD_EST_HEIGHT = 210;
const MAX_SPOTLIGHT_HEIGHT = 280;

const EditorTour: React.FC<EditorTourProps> = ({
  isPropertiesPanelCollapsed,
  setPropertiesPanelCollapsed,
}) => {
  const [tourId, setTourId] = useState<TourId | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  const snapshotRef = useRef<{
    selectedKeys: Set<string>;
    wasCollapsed: boolean;
  } | null>(null);
  const rafRef = useRef<number | null>(null);
  const collapsedRef = useRef(isPropertiesPanelCollapsed);
  collapsedRef.current = isPropertiesPanelCollapsed;

  const steps = tourId ? TOUR_STEPS[tourId] : [];
  const step = steps[stepIndex];
  const total = steps.length;
  const isLast = stepIndex >= total - 1;

  const restoreSnapshot = useCallback(() => {
    const snap = snapshotRef.current;
    if (!snap) return;
    snapshotRef.current = null;
    useKeyboardStore.setState({ selectedKeys: new Set(snap.selectedKeys) });
    setPropertiesPanelCollapsed(snap.wasCollapsed);
  }, [setPropertiesPanelCollapsed]);

  const beginTour = useCallback((id: TourId) => {
    if (!snapshotRef.current) {
      snapshotRef.current = {
        selectedKeys: new Set(useKeyboardStore.getState().selectedKeys),
        wasCollapsed: collapsedRef.current,
      };
    }
    setTourId(id);
    setStepIndex(0);
    setTourOpen(true);
  }, []);

  const endTour = useCallback(
    (markSeen = true) => {
      if (markSeen) {
        markTourSeen();
      }
      setTourId(null);
      setRect(null);
      setTourOpen(false);
      restoreSnapshot();
      window.dispatchEvent(new CustomEvent('klc:tour-closed'));
    },
    [restoreSnapshot]
  );

  // Auto-start welcome card on first visit to the editor route ("/").
  useEffect(() => {
    if (window.location.pathname !== '/') return;
    if (hasSeenTour()) return;
    const t = window.setTimeout(() => {
      if (!hasSeenTour()) {
        beginTour('main');
      }
    }, 500);
    return () => window.clearTimeout(t);
  }, [beginTour]);

  // Allow Help menu / header button / command palette to start any tour.
  useEffect(() => {
    const handler = (e: Event) => {
      const id = ((e as CustomEvent).detail?.id as TourId | undefined) || 'main';
      if (TOUR_STEPS[id]) {
        beginTour(id);
      }
    };
    window.addEventListener('klc:start-tour', handler);
    return () => window.removeEventListener('klc:start-tour', handler);
  }, [beginTour]);

  // Clean up global flag on unmount.
  useEffect(() => {
    return () => {
      setTourOpen(false);
    };
  }, []);

  const measure = useCallback(() => {
    setIsMobile(window.innerWidth <= 768);
    if (!step?.target) {
      setRect(null);
      return;
    }
    const el = document.querySelector(step.target);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) {
      setRect(null);
      return;
    }
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step]);

  // Prepare step prerequisites (expand panel / temporarily select a key) and scroll target into view.
  useEffect(() => {
    if (!tourId || !step) return;
    let cancelled = false;

    if (step.needsPropertiesOpen && collapsedRef.current) {
      setPropertiesPanelCollapsed(false);
    }
    if (step.needsSelectedKey) {
      const state = useKeyboardStore.getState();
      if (state.selectedKeys.size === 0 && state.keyboard.keys.length > 0) {
        useKeyboardStore.setState({ selectedKeys: new Set([state.keyboard.keys[0].id]) });
      }
    }

    if (!step.target) {
      setRect(null);
      return;
    }

    let tries = 0;
    const locate = () => {
      if (cancelled) return;
      const el = document.querySelector(step.target!);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        window.setTimeout(() => {
          if (!cancelled) measure();
        }, 220);
        return;
      }
      tries += 1;
      if (tries < 15) {
        window.setTimeout(locate, 80);
      } else {
        setRect(null);
      }
    };
    const t = window.setTimeout(locate, 50);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [tourId, stepIndex, step, measure, setPropertiesPanelCollapsed]);

  // Keep spotlight aligned on scroll / resize.
  useEffect(() => {
    if (!tourId) return;
    const onMove = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(measure);
    };
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [tourId, measure]);

  const next = useCallback(() => {
    if (isLast) {
      endTour(true);
    } else {
      setStepIndex((i) => Math.min(i + 1, total - 1));
    }
  }, [isLast, endTour, total]);

  const prev = useCallback(() => {
    setStepIndex((i) => Math.max(i - 1, 0));
  }, []);

  // Keyboard navigation while tour is open (capture phase to ensure editor doesn't consume it).
  useEffect(() => {
    if (!tourId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        endTour(true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        prev();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [tourId, endTour, next, prev]);

  if (!tourId || !step) return null;

  const placement: TourPlacement = step.placement ?? 'bottom';
  const dispHeight = rect ? Math.min(rect.height, MAX_SPOTLIGHT_HEIGHT) : 0;

  let cardStyle: React.CSSProperties;
  if (isMobile) {
    cardStyle = {};
  } else if (placement === 'center' || !rect) {
    cardStyle = { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
  } else {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = rect.left + rect.width / 2 - CARD_WIDTH / 2;
    left = Math.max(12, Math.min(left, vw - CARD_WIDTH - 12));
    const belowTop = rect.top + dispHeight + GAP;
    if (belowTop + CARD_EST_HEIGHT < vh) {
      cardStyle = { top: belowTop, left };
    } else if (rect.top - GAP - CARD_EST_HEIGHT > 0) {
      cardStyle = { top: rect.top - GAP, left, transform: 'translateY(-100%)' };
    } else {
      cardStyle = { bottom: 24, left };
    }
  }

  const isWelcome = tourId === 'main' && stepIndex === 0;

  const overlay = (
    <div
      className="klc-tour-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Guided tour"
      data-testid="klc-tour-dialog"
    >
      {rect ? (
        <div
          className="klc-tour-spotlight"
          style={{
            top: Math.max(0, rect.top - PADDING),
            left: Math.max(0, rect.left - PADDING),
            width: rect.width + PADDING * 2,
            height: dispHeight + PADDING * 2,
          }}
        />
      ) : (
        <div className="klc-tour-backdrop" />
      )}

      <div
        className={isMobile ? 'klc-tour-card klc-tour-card-mobile' : 'klc-tour-card'}
        style={cardStyle}
      >
        <div className="klc-tour-card-header">
          <h3 className="klc-tour-title">{step.title}</h3>
          <button
            type="button"
            className="klc-tour-close"
            onClick={() => endTour(true)}
            aria-label="Skip tour"
          >
            <X size={16} />
          </button>
        </div>

        <p className="klc-tour-body">{step.body}</p>

        <div className="klc-tour-footer">
          <span className="klc-tour-progress" data-testid="klc-tour-progress">
            {stepIndex + 1} / {total}
          </span>
          <div className="klc-tour-actions">
            <button
              type="button"
              className="klc-tour-btn klc-tour-btn-ghost"
              onClick={() => endTour(true)}
            >
              Skip
            </button>
            {stepIndex > 0 && (
              <button
                type="button"
                className="klc-tour-btn klc-tour-btn-outline"
                onClick={prev}
              >
                <ChevronLeft size={14} />
                Back
              </button>
            )}
            <button
              type="button"
              className="klc-tour-btn klc-tour-btn-primary"
              onClick={next}
            >
              {isWelcome ? 'Take a 1-minute tour' : isLast ? 'Done' : 'Next'}
              {!isLast && <ChevronRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
};

export default EditorTour;
