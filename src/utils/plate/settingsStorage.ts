import { DEFAULT_PLATE_SETTINGS, type PlateSettings } from './types';

export const PLATE_SETTINGS_STORAGE_KEY = 'klc_plate_settings_v1';

export function loadPlateSettings(): PlateSettings {
  try {
    const raw = window.localStorage.getItem(PLATE_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PLATE_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PlateSettings>;
    return {
      ...DEFAULT_PLATE_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_PLATE_SETTINGS };
  }
}

export function savePlateSettings(settings: PlateSettings): void {
  try {
    window.localStorage.setItem(PLATE_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
