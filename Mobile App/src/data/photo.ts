import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { photoSource, type PhotoField } from './api';
import { MAX_PHOTO_BYTES, MAX_PHOTO_SIDE, QUALITY_STEPS, fitWithin } from './photo-limits';
import type { ScanDetail } from './types';

/**
 * Returns an upright JPEG, at most 1280 px on its longest side and 800 KB, like the website does.
 * Loading the photo applies the rotation that phones store in it, and also converts HEIC, PNG and WEBP.
 */
export async function preparePhoto(uri: string): Promise<string> {
  // Shrinking while decoding keeps a 50-megapixel photo from ever being fully in memory
  const context = ImageManipulator.manipulate(uri, { maxWidth: MAX_PHOTO_SIDE, maxHeight: MAX_PHOTO_SIDE });
  const original = await context.renderAsync();
  const size = fitWithin(original.width, original.height);
  const image = size ? await context.resize(size).renderAsync() : original;

  let result = '';
  for (const quality of QUALITY_STEPS) {
    if (result) removeFile(result);
    result = (await image.saveAsync({ format: SaveFormat.JPEG, compress: quality })).uri;
    if (new File(result).size <= MAX_PHOTO_BYTES) break;
  }
  return result;
}

export function removeFile(uri: string | undefined) {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // It is a temporary file, so Android will clear it later
  }
}

const STORED_AS: Record<PhotoField, keyof ScanDetail['images']> = {
  front: 'front',
  left_profile: 'left',
  right_profile: 'right',
  hairline: 'hairline',
  top_scalp: 'top_scalp',
};

/** The phone already has these photos, so the result can show them at once instead of downloading them again. */
export async function keepForDisplay(photos: Partial<Record<PhotoField, string>>, scan: ScanDetail) {
  await Promise.allSettled(
    Object.entries(photos).map(([field, uri]) => {
      const stored = photoSource(scan.images[STORED_AS[field as PhotoField]]);
      return stored ? Image.writeToCacheAsync(uri, stored.cacheKey) : undefined;
    })
  );
}
