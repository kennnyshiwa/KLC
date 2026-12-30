/**
 * Lazy loader for maker.js so it is code-split out of the main bundle
 * and only fetched when the user opens the Plate Generator.
 */

import type MakerJs from 'makerjs';

const IMPORT_TIMEOUT_MS = 30_000;

let loadedMakerJs: typeof MakerJs | null = null;
let loadingPromise: Promise<typeof MakerJs> | null = null;

export async function getMakerJs(): Promise<typeof MakerJs> {
  if (loadedMakerJs) return loadedMakerJs;
  if (loadingPromise) return loadingPromise;

  loadingPromise = Promise.race([
    import('makerjs').then((mod) => {
      const resolved = ((mod as unknown as { default?: typeof MakerJs }).default ?? mod) as typeof MakerJs;
      loadedMakerJs = resolved;
      return resolved;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`maker.js failed to load within ${IMPORT_TIMEOUT_MS}ms`));
      }, IMPORT_TIMEOUT_MS);
    }),
  ]).finally(() => {
    loadingPromise = null;
  });

  return loadingPromise;
}

export function isMakerJsLoaded(): boolean {
  return loadedMakerJs !== null;
}
