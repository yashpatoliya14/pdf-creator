/**
 * Compress an image File using the Canvas API.
 *
 * Strategy:
 * - Resize so the longest side is ≤ maxDimension (default 1600px — sharp on A4)
 * - Output as JPEG at the given quality (default 0.82 — visually excellent, ~60-70% smaller)
 * - Skip compression if the file is already small (< 200 KB)
 *
 * Returns a new File + an object-URL preview string.
 */

const DEFAULT_MAX_DIMENSION = 1600; // px – enough for crisp A4 print
const DEFAULT_QUALITY = 0.82;
const SKIP_THRESHOLD = 200 * 1024; // 200 KB

interface CompressedImage {
  file: File;
  preview: string;
}

export function compressImage(
  file: File,
  maxDimension = DEFAULT_MAX_DIMENSION,
  quality = DEFAULT_QUALITY
): Promise<CompressedImage> {
  return new Promise((resolve, reject) => {
    // If the file is already tiny, skip compression
    if (file.size < SKIP_THRESHOLD) {
      resolve({ file, preview: URL.createObjectURL(file) });
      return;
    }

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      let { width, height } = img;

      // Only downscale, never upscale
      if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(maxDimension / width, maxDimension / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        // Fallback — no canvas support
        URL.revokeObjectURL(url);
        resolve({ file, preview: URL.createObjectURL(file) });
        return;
      }

      // Use high-quality resampling
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);

          if (!blob) {
            resolve({ file, preview: URL.createObjectURL(file) });
            return;
          }

          // Keep original name but change extension
          const baseName = file.name.replace(/\.[^.]+$/, '');
          const compressedFile = new File([blob], `${baseName}.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          });

          const preview = URL.createObjectURL(compressedFile);

          resolve({ file: compressedFile, preview });
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      // On error, fall back to original
      resolve({ file, preview: URL.createObjectURL(file) });
    };

    img.src = url;
  });
}

/**
 * Compress multiple images in parallel with a concurrency limit.
 */
export async function compressImages(
  files: File[],
  maxDimension = DEFAULT_MAX_DIMENSION,
  quality = DEFAULT_QUALITY,
  concurrency = 3
): Promise<CompressedImage[]> {
  const results: CompressedImage[] = [];

  for (let i = 0; i < files.length; i += concurrency) {
    const batch = files.slice(i, i + concurrency);
    const batchResults = await Promise.all(
      batch.map((f) => compressImage(f, maxDimension, quality))
    );
    results.push(...batchResults);
  }

  return results;
}
