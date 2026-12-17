/**
 * Twibbon Canvas Compositing & Coverage Guard Engine
 * Logical coordinate space: 1080 × 1920 px (9:16 portrait)
 * Identical render pipeline for both live preview and HD PNG export.
 */

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;
export const MASK_SCALE = 10; // 108 × 192 analysis grid

export function getCanvasDimensions() {
  return {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
  };
}

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 3.0;
export const ROTATION_MIN = -180;
export const ROTATION_MAX = 180;
export const POS_X_MIN = -CANVAS_WIDTH;
export const POS_X_MAX = CANVAS_WIDTH * 2;
export const POS_Y_MIN = -CANVAS_HEIGHT;
export const POS_Y_MAX = CANVAS_HEIGHT * 2;

const MAX_ALLOWED_UNCOVERED_RATIO = 0.004; // 0.4% tolerance for hairline anti-aliasing

/**
 * Editable pill text coordinates for Frame 1 (1080 × 1920).
 */
export const FRAME_1_TEXT_BOX = {
  x: 437,
  y: 1634,
  maxWidth: 550,
  fontSize: 82,
  minFontSize: 28,
  color: '#082f73',
};

export function createDefaultTransform(canvasWidth = CANVAS_WIDTH, canvasHeight = CANVAS_HEIGHT) {
  return {
    x: canvasWidth / 2,
    y: canvasHeight / 2,
    zoom: 1,
    rotationDeg: 0,
    flipX: false,
    flipY: false,
  };
}

export function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampTransform(t) {
  return {
    x: clamp(t.x, POS_X_MIN, POS_X_MAX),
    y: clamp(t.y, POS_Y_MIN, POS_Y_MAX),
    zoom: clamp(t.zoom, ZOOM_MIN, ZOOM_MAX),
    rotationDeg: clamp(t.rotationDeg, ROTATION_MIN, ROTATION_MAX),
    flipX: Boolean(t.flipX),
    flipY: Boolean(t.flipY),
  };
}

export function normalizeRotationDeg(deg) {
  let normalized = ((deg + 180) % 360 + 360) % 360 - 180;
  if (normalized === -180 && deg > 0) normalized = 180;
  return Math.round(normalized);
}

/**
 * Compute base cover scale so default zoom=1 fills 1080 × 1920 completely.
 */
export function getPhotoScale(photo, zoom, canvasWidth = CANVAS_WIDTH, canvasHeight = CANVAS_HEIGHT) {
  const baseScale = Math.max(canvasWidth / photo.width, canvasHeight / photo.height);
  return baseScale * zoom;
}

/**
 * Render custom user text inside Frame 1's bottom white pill:
 * Letters/spaces use MeproExoren; symbols & digits use Montserrat.
 */
export function renderFrame1Text(ctx, text, cfg = FRAME_1_TEXT_BOX) {
  const clean = typeof text === 'string' ? text.trim() : '';
  if (!clean) return;

  const segments = clean.match(/[A-Za-z ]+|[^A-Za-z ]+/g) || [clean];
  const getFont = (seg, size) =>
    /^[A-Za-z ]+$/.test(seg)
      ? `700 ${size}px "MeproExoren", "Montserrat", sans-serif`
      : `800 ${size}px "Montserrat", "Plus Jakarta Sans", system-ui, sans-serif`;

  const measureTotalWidth = (size) => {
    let total = 0;
    for (const seg of segments) {
      ctx.font = getFont(seg, size);
      total += ctx.measureText(seg).width;
    }
    return total;
  };

  let size = cfg.fontSize;
  ctx.save();
  ctx.fillStyle = cfg.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  while (size > cfg.minFontSize && measureTotalWidth(size) > cfg.maxWidth) {
    size -= 2;
  }

  const totalWidth = measureTotalWidth(size);
  const scaleX = totalWidth > cfg.maxWidth ? cfg.maxWidth / totalWidth : 1;
  ctx.translate(cfg.x, cfg.y);
  ctx.scale(scaleX, 1);

  let cursorX = -totalWidth / 2;
  for (const seg of segments) {
    ctx.font = getFont(seg, size);
    ctx.fillText(seg, cursorX, 0);
    cursorX += ctx.measureText(seg).width;
  }
  ctx.restore();
}

/**
 * Render photo behind fixed frame onto a CanvasRenderingContext2D.
 * No checkerboard, no UI overlays, no watermarks — pure artwork composition.
 */
export function renderComposition(ctx, photo, frameImage, transform, frame1Text = '', canvasDims = null) {
  const cw = canvasDims?.width || CANVAS_WIDTH;
  const ch = canvasDims?.height || CANVAS_HEIGHT;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (photo && photo.source) {
    const s = getPhotoScale(photo, transform.zoom, cw, ch);
    const rad = (transform.rotationDeg * Math.PI) / 180;

    ctx.save();
    ctx.translate(transform.x, transform.y);
    ctx.rotate(rad);
    ctx.scale(s * (transform.flipX ? -1 : 1), s * (transform.flipY ? -1 : 1));
    ctx.drawImage(photo.source, -photo.width / 2, -photo.height / 2, photo.width, photo.height);
    ctx.restore();
  }

  if (frameImage) {
    ctx.drawImage(frameImage, 0, 0, cw, ch);
  }
  if (frame1Text) {
    renderFrame1Text(ctx, frame1Text);
  }
}

/**
 * Verify that the transformed photo covers the frame's primary transparent window.
 * Uses exact inverse transform from canvas coordinates back to photo local coordinates.
 */
export function checkPhotoCoverage(photo, maskPoints, transform, canvasDims = null) {
  if (!photo || !photo.source) {
    return { covered: false, uncoveredRatio: 1 };
  }

  const cw = canvasDims?.width || CANVAS_WIDTH;
  const ch = canvasDims?.height || CANVAS_HEIGHT;
  const s = getPhotoScale(photo, transform.zoom, cw, ch);
  if (!Number.isFinite(s) || s <= 0) {
    return { covered: false, uncoveredRatio: 1 };
  }

  const rad = (transform.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const halfW = photo.width / 2 + 0.5;
  const halfH = photo.height / 2 + 0.5;

  // If no mask points are provided (defensive fallback), verify the 4 canvas corners
  if (!maskPoints || maskPoints.length < 2) {
    const corners = [
      [0, 0],
      [cw, 0],
      [cw, ch],
      [0, ch],
    ];
    for (const [cx, cy] of corners) {
      const dx = cx - transform.x;
      const dy = cy - transform.y;
      const rx = (dx * cos + dy * sin) / s;
      const ry = (-dx * sin + dy * cos) / s;
      if (Math.abs(rx) > halfW || Math.abs(ry) > halfH) {
        return { covered: false, uncoveredRatio: 1 };
      }
    }
    return { covered: true, uncoveredRatio: 0 };
  }

  const totalPoints = maskPoints.length / 2;
  let uncovered = 0;

  for (let i = 0; i < maskPoints.length; i += 2) {
    const cx = maskPoints[i];
    const cy = maskPoints[i + 1];
    const dx = cx - transform.x;
    const dy = cy - transform.y;
    const rx = (dx * cos + dy * sin) / s;
    const ry = (-dx * sin + dy * cos) / s;

    if (Math.abs(rx) > halfW || Math.abs(ry) > halfH) {
      uncovered += 1;
    }
  }

  const uncoveredRatio = uncovered / totalPoints;
  return {
    covered: uncoveredRatio <= MAX_ALLOWED_UNCOVERED_RATIO,
    uncoveredRatio,
  };
}

function dataUrlToBlob(dataUrl) {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binStr = atob(parts[1]);
  const len = binStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Synchronous PNG Blob export (preserves iOS Safari/Chrome user-gesture activation).
 */
export function exportCompositionPngSync(photo, frameImage, transform, frame1Text = '', canvasDims = null) {
  const cw = canvasDims?.width || CANVAS_WIDTH;
  const ch = canvasDims?.height || CANVAS_HEIGHT;
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = cw;
  exportCanvas.height = ch;
  const ctx = exportCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal membuat canvas ekspor.');
  }

  renderComposition(ctx, photo, frameImage, transform, frame1Text, canvasDims);

  const dataUrl = exportCanvas.toDataURL('image/png');
  exportCanvas.width = 0;
  exportCanvas.height = 0;
  const blob = dataUrlToBlob(dataUrl);
  if (!blob || blob.size === 0) {
    throw new Error('Twibbon belum berhasil disiapkan. Coba unduh kembali.');
  }
  return blob;
}

/**
 * Render final PNG Blob on an isolated offscreen export canvas.
 */
export function exportCompositionPng(photo, frameImage, transform, frame1Text = '', canvasDims = null) {
  return new Promise((resolve, reject) => {
    try {
      const cw = canvasDims?.width || CANVAS_WIDTH;
      const ch = canvasDims?.height || CANVAS_HEIGHT;
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = cw;
      exportCanvas.height = ch;
      const ctx = exportCanvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Gagal membuat canvas ekspor.'));
        return;
      }

      renderComposition(ctx, photo, frameImage, transform, frame1Text, canvasDims);

      exportCanvas.toBlob(
        (blob) => {
          exportCanvas.width = 0;
          exportCanvas.height = 0;
          if (!blob || blob.size === 0) {
            reject(new Error('Twibbon belum berhasil disiapkan. Coba unduh kembali.'));
            return;
          }
          resolve(blob);
        },
        'image/png',
      );
    } catch {
      reject(new Error('Twibbon belum berhasil disiapkan. Coba unduh kembali.'));
    }
  });
}
