import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  dispatchEditorAction,
  hasSeenTour,
  hasSeenWhatsNew,
  isTourOpen,
  markWhatsNewSeen,
  startTour,
} from './tour/tourStorage';

const WhatsNewBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const evaluate = () => {
      if (window.location.pathname !== '/') {
        setVisible(false);
        return;
      }
      if (hasSeenWhatsNew() || isTourOpen() || !hasSeenTour()) {
        setVisible(false);
        return;
      }
      setVisible(true);
    };

    const timer = window.setTimeout(evaluate, 900);
    window.addEventListener('klc:tour-closed', evaluate);
    window.addEventListener('klc:hints-reset', evaluate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('klc:tour-closed', evaluate);
      window.removeEventListener('klc:hints-reset', evaluate);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    markWhatsNewSeen();
    setVisible(false);
  };

  return (
    <div
      className="klc-whats-new"
      role="status"
      aria-label="What's new in KLC"
      data-testid="whats-new-banner"
    >
      <div className="klc-whats-new-header">
        <span className="klc-whats-new-badge">
          <Sparkles size={14} />
          What’s new
        </span>
        <button
          type="button"
          className="klc-whats-new-close"
          onClick={dismiss}
          aria-label="Dismiss what's new"
        >
          <X size={14} />
        </button>
      </div>
      <p className="klc-whats-new-text">
        New in KLC: <strong>Plate Generator (SVG/DXF)</strong>,{' '}
        <strong>Import from Photo</strong>, and an interactive{' '}
        <strong>Guided Tour</strong>.
      </p>
      <div className="klc-whats-new-actions">
        <button
          type="button"
          className="klc-whats-new-btn"
          onClick={() => {
            dismiss();
            dispatchEditorAction('open-plate');
          }}
        >
          Plate Generator
        </button>
        <button
          type="button"
          className="klc-whats-new-btn"
          onClick={() => {
            dismiss();
            dispatchEditorAction('open-photo-import');
          }}
        >
          Photo Import
        </button>
        <button
          type="button"
          className="klc-whats-new-btn klc-whats-new-btn-primary"
          onClick={() => {
            dismiss();
            startTour('main');
          }}
        >
          Take the Tour
        </button>
      </div>
    </div>
  );
};

export default WhatsNewBanner;
