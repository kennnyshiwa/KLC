export type TourId = 'main' | 'special-keys' | 'legends' | 'plate';

export const TOUR_SEEN_KEY = 'klc:tour-seen:v1';
export const WHATS_NEW_SEEN_KEY = 'klc:whats-new-seen:v1';
export const HINT_FIRST_SELECT_KEY = 'klc:hint-dismissed:first-select:v1';

let tourOpenFlag = false;

export function isTourOpen(): boolean {
  return tourOpenFlag;
}

export function setTourOpen(open: boolean): void {
  tourOpenFlag = open;
}

export function hasSeenTour(): boolean {
  try {
    return window.localStorage.getItem(TOUR_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markTourSeen(): void {
  try {
    window.localStorage.setItem(TOUR_SEEN_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function hasSeenWhatsNew(): boolean {
  try {
    return window.localStorage.getItem(WHATS_NEW_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markWhatsNewSeen(): void {
  try {
    window.localStorage.setItem(WHATS_NEW_SEEN_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function isHintDismissed(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function dismissHint(key: string): void {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    /* ignore */
  }
}

export function resetAllHints(): void {
  try {
    window.localStorage.removeItem(HINT_FIRST_SELECT_KEY);
    window.localStorage.removeItem(WHATS_NEW_SEEN_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent('klc:hints-reset'));
}

export function startTour(id: TourId = 'main'): void {
  window.dispatchEvent(new CustomEvent('klc:start-tour', { detail: { id } }));
}

export function dispatchEditorAction(action: string, detail?: Record<string, unknown>): void {
  window.dispatchEvent(new CustomEvent('klc:editor-action', { detail: { action, ...detail } }));
}
