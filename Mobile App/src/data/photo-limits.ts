// The server keeps photos at up to 1280 px, and Vercel refuses requests over 4.5 MB.
// Five photos at these limits stay safely below that. Same values as frontend/src/imageResize.ts.
export const MAX_PHOTO_SIDE = 1280;
export const MAX_PHOTO_BYTES = 800 * 1024;
export const QUALITY_STEPS = [0.9, 0.8, 0.7, 0.55, 0.4] as const;

/** The size to shrink to, or null when the photo is already small enough. */
export function fitWithin(width: number, height: number, max = MAX_PHOTO_SIDE): { width: number; height: number } | null {
  const longest = Math.max(width, height);
  if (longest <= max) return null;
  const scale = max / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
