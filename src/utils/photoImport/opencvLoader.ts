/**
 * Lazy loader for @techstark/opencv-js.
 * OpenCV WASM (~3.7 MB gzipped) is kept in its own dynamic chunk and is ONLY
 * fetched when the user opens the Experimental Photo Import tool.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OpenCV = any;

const LOAD_TIMEOUT_MS = 45_000;

let cachedCv: OpenCV | null = null;
let loadingPromise: Promise<OpenCV> | null = null;

function resolveOpenCVRuntime(raw: OpenCV): Promise<OpenCV> {
  if (!raw) {
    return Promise.reject(new Error('OpenCV module exported an empty value.'));
  }

  // @techstark/opencv-js v5 returns a Promise when WASM is still initializing
  if (typeof raw.then === 'function') {
    return raw.then((resolved: OpenCV) => resolveOpenCVRuntime(resolved));
  }

  if (typeof raw.Mat === 'function') {
    return Promise.resolve(raw);
  }

  // Fallback for builds that use onRuntimeInitialized
  return new Promise<OpenCV>((resolve, reject) => {
    const prev = raw.onRuntimeInitialized;
    raw.onRuntimeInitialized = () => {
      try {
        if (typeof prev === 'function') prev();
      } catch {
        // ignore
      }
      if (typeof raw.Mat === 'function') {
        resolve(raw);
      } else {
        reject(new Error('OpenCV runtime initialized without Mat constructor.'));
      }
    };
  });
}

export async function loadOpenCV(): Promise<OpenCV> {
  if (cachedCv) return cachedCv;
  if (loadingPromise) return loadingPromise;

  loadingPromise = Promise.race([
    import('@techstark/opencv-js').then(async (mod) => {
      const raw = (mod as unknown as { default?: OpenCV }).default ?? mod;
      const cv = await resolveOpenCVRuntime(raw);
      cachedCv = cv;
      return cv;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error('OpenCV timed out while loading. Please check your connection and try again.'));
      }, LOAD_TIMEOUT_MS);
    }),
  ]).catch((err) => {
    loadingPromise = null;
    throw err;
  });

  return loadingPromise;
}

export function isOpenCVLoaded(): boolean {
  return cachedCv !== null;
}
