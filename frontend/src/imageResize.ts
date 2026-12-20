// The server stores scan photos at up to 1280 px, so sending more only wastes bandwidth,
// and Vercel rejects any request over 4.5 MB. Five photos at these limits stay well below that.
const MAX_DIMENSION = 1280;
const MAX_BYTES = 800 * 1024;

const toJpeg = (canvas: HTMLCanvasElement, quality: number): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process this photo.'))), 'image/jpeg', quality)
  );

/** Returns an upright JPEG, at most 1280 px on its longest side and 800 KB. */
export async function prepareScanPhoto(source: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    // "from-image" applies the rotation that phones record in the photo's metadata
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('This photo could not be read. Please try a different JPEG, PNG or WEBP image.');
  }
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot process photos.');
  ctx.fillStyle = '#ffffff'; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let blob = await toJpeg(canvas, 0.9);
  for (const quality of [0.8, 0.7, 0.55, 0.4]) {
    if (blob.size <= MAX_BYTES) break;
    blob = await toJpeg(canvas, quality);
  }
  return blob;
}
