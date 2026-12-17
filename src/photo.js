/**
 * Local Photo Validator & Orientation-Safe Decoder
 * - Accepts JPG, JPEG, PNG, WebP only (verified via magic bytes + actual decode)
 * - Enforces 10 MB size limit
 * - Uses browser-native EXIF orientation once (no double rotation)
 * - Caps working dimensions to 4096 px longest edge without upscaling
 * - Zero network upload, zero browser storage
 */

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_WORKING_EDGE = 4096;
const LOW_RES_THRESHOLD = 600;

export class PhotoValidationError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'PhotoValidationError';
    this.code = code;
  }
}

/**
 * Inspect first 12 bytes to verify actual JPEG, PNG, or WebP file signature.
 */
async function detectImageSignature(file) {
  const headerBuffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuffer);
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

/**
 * Fallback decoder using HTMLImageElement (applies EXIF orientation automatically
 * in modern browsers via default `image-orientation: from-image`).
 */
function decodeViaImageElement(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';

    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          // Copy onto normalized working canvas so we can immediately revoke objectUrl
          // and guarantee clean intrinsic pixel dimensions with EXIF already baked in.
          const normalized = normalizeSourceSize(img, img.naturalWidth, img.naturalHeight);
          URL.revokeObjectURL(objectUrl);
          resolve(normalized);
        } else {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Dimensi gambar tidak valid.'));
        }
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gambar tidak dapat didekode.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Downsample only if longest edge exceeds MAX_WORKING_EDGE (never upscale).
 */
function normalizeSourceSize(drawable, rawWidth, rawHeight) {
  const longestEdge = Math.max(rawWidth, rawHeight);
  let targetW = rawWidth;
  let targetH = rawHeight;

  if (longestEdge > MAX_WORKING_EDGE) {
    const ratio = MAX_WORKING_EDGE / longestEdge;
    targetW = Math.max(1, Math.round(rawWidth * ratio));
    targetH = Math.max(1, Math.round(rawHeight * ratio));
  }

  const workCanvas = document.createElement('canvas');
  workCanvas.width = targetW;
  workCanvas.height = targetH;
  const ctx = workCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tidak dapat menyiapkan ruang kerja gambar.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(drawable, 0, 0, targetW, targetH);

  // Release original ImageBitmap if applicable
  if (typeof ImageBitmap !== 'undefined' && drawable instanceof ImageBitmap) {
    drawable.close();
  }

  return {
    source: workCanvas,
    width: targetW,
    height: targetH,
    lowResWarning: Math.min(rawWidth, rawHeight) < LOW_RES_THRESHOLD,
    dispose() {
      workCanvas.width = 0;
      workCanvas.height = 0;
    },
  };
}

/**
 * Validate and decode a user-selected File into an orientation-normalized canvas source.
 */
export async function loadUserPhoto(file) {
  if (!file) {
    throw new PhotoValidationError('Foto tidak dapat dibuka. Coba JPG, PNG, atau WebP.', 'EMPTY');
  }

  if (file.size > MAX_PHOTO_BYTES) {
    throw new PhotoValidationError('Ukuran foto melebihi 10 MB.', 'OVERSIZED');
  }

  if (file.size === 0) {
    throw new PhotoValidationError('Foto tidak dapat dibuka. Coba JPG, PNG, atau WebP.', 'UNSUPPORTED');
  }

  const detectedMime = await detectImageSignature(file);
  if (!detectedMime) {
    throw new PhotoValidationError('Foto tidak dapat dibuka. Coba JPG, PNG, atau WebP.', 'UNSUPPORTED');
  }

  // Prefer createImageBitmap with native EXIF orientation; fallback cleanly if unavailable
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      if (!bitmap || bitmap.width <= 0 || bitmap.height <= 0) {
        if (bitmap) bitmap.close();
        throw new Error('Bitmap kosong.');
      }

      // If within working edge limit, keep ImageBitmap directly for blazing-fast GPU rendering
      if (Math.max(bitmap.width, bitmap.height) <= MAX_WORKING_EDGE) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          lowResWarning: Math.min(bitmap.width, bitmap.height) < LOW_RES_THRESHOLD,
          dispose() {
            bitmap.close();
          },
        };
      }

      return normalizeSourceSize(bitmap, bitmap.width, bitmap.height);
    } catch {
      // Fallback to HTMLImageElement decoder (handles browsers that reject options dict)
      try {
        return await decodeViaImageElement(file);
      } catch {
        throw new PhotoValidationError('Foto tidak dapat dibuka. Coba JPG, PNG, atau WebP.', 'DECODE_FAILED');
      }
    }
  }

  try {
    return await decodeViaImageElement(file);
  } catch {
    throw new PhotoValidationError('Foto tidak dapat dibuka. Coba JPG, PNG, atau WebP.', 'DECODE_FAILED');
  }
}
