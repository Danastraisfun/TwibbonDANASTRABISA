/**
 * Twibbon Canvas Compositing & Coverage Guard Engine
 * Logical coordinate space: 1080 × 1920 px (9:16 portrait)
 * Identical render pipeline for both live preview and HD PNG export.
 */

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;
export const CANVAS_HEIGHT_4X5 = 1350;
export const MASK_SCALE = 10; // 108 × 192 (or 108 × 135) analysis grid

export function getCanvasDimensions(ratio = '9x16') {
  return {
    width: CANVAS_WIDTH,
    height: ratio === '4x5' ? CANVAS_HEIGHT_4X5 : CANVAS_HEIGHT,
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
 * Maroon card bounding box for Frame 4 (1080 × 1920):
 * Outside this box renders Black & White; inside cutout renders Full Color.
 */
export const FRAME_4_COLOR_BOX = { x: 38, y: 384, width: 1008, height: 1157 };
export const FRAME_4_COLOR_BOX_4X5 = { x: 127, y: 203, width: 823, height: 945 };

/**
 * Editable badge text coordinates for Frame 5 (1080 × 1920 & 1080 × 1350).
 */
export const FRAME_5_BADGES = {
  line1: { x: 540, y: 1468, maxWidth: 700, fontSize: 42, minFontSize: 22, color: '#881326' },
  line2: { x: 540, y: 1578, maxWidth: 560, fontSize: 28, minFontSize: 16, color: '#074735' },
};
export const FRAME_5_BADGES_4X5 = {
  line1: { x: 540, y: 1053, maxWidth: 700, fontSize: 40, minFontSize: 22, color: '#881326' },
  line2: { x: 540, y: 1131, maxWidth: 560, fontSize: 26, minFontSize: 16, color: '#074735' },
};

/**
 * Exact 4 photo window slots for Frame 3 (9:16 & 4:5 logical coordinates).
 * Each box includes a 6px bleed under the opaque frame border.
 */
export const FRAME_3_SLOTS = [
  { id: 0, label: 'Foto 1', x: 66, y: 418, width: 456, height: 528 },
  { id: 1, label: 'Foto 2', x: 558, y: 150, width: 456, height: 572 },
  { id: 2, label: 'Foto 3', x: 66, y: 974, width: 456, height: 508 },
  { id: 3, label: 'Foto 4', x: 558, y: 754, width: 456, height: 572 },
];
export const FRAME_3_SLOTS_4X5 = [
  { id: 0, label: 'Foto 1', x: 110, y: 294, width: 413, height: 311 },
  { id: 1, label: 'Foto 2', x: 562, y: 129, width: 411, height: 369 },
  { id: 2, label: 'Foto 3', x: 108, y: 633, width: 414, height: 312 },
  { id: 3, label: 'Foto 4', x: 560, y: 527, width: 413, height: 341 },
];

export function createDefaultSlotTransform(slot) {
  return {
    x: slot.x + slot.width / 2,
    y: slot.y + slot.height / 2,
    zoom: 1,
    rotationDeg: 0,
    flipX: false,
    flipY: false,
  };
}

export function getSlotPhotoScale(photo, slot, zoom) {
  const baseScale = Math.max(slot.width / photo.width, slot.height / photo.height);
  return baseScale * zoom;
}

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
 * Render photo behind fixed frame onto a CanvasRenderingContext2D.
 * No checkerboard, no UI overlays, no watermarks — pure artwork composition.
 */
export function renderFrameBadgeText(ctx, badgeText, badgeConfig = FRAME_5_BADGES) {
  if (!badgeText) return;
  const entries = [
    { text: (badgeText.line1 || '').trim(), cfg: badgeConfig.line1, weight: '800' },
    { text: (badgeText.line2 || '').trim(), cfg: badgeConfig.line2, weight: '700' },
  ];

  for (const item of entries) {
    if (!item.text) continue;
    const { cfg, weight } = item;
    let size = cfg.fontSize;
    ctx.save();
    ctx.fillStyle = cfg.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    while (size > cfg.minFontSize) {
      ctx.font = `${weight} ${size}px "Yakarta", "Plus Jakarta Sans", system-ui, sans-serif`;
      if (ctx.measureText(item.text).width <= cfg.maxWidth) break;
      size -= 2;
    }
    ctx.font = `${weight} ${size}px "Yakarta", "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(item.text, cfg.x, cfg.y, cfg.maxWidth);
    ctx.restore();
  }
}

export function renderComposition(ctx, photo, frameImage, transform, badgeText = null, canvasDims = null) {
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
  if (badgeText) {
    const badgeCfg = ch === CANVAS_HEIGHT_4X5 ? FRAME_5_BADGES_4X5 : FRAME_5_BADGES;
    renderFrameBadgeText(ctx, badgeText, badgeCfg);
  }
}

/**
 * Lazily build & cache a grayscale canvas copy of the user photo.
 * Uses ctx.filter when supported, with pixel-luminance fallback for older iOS Safari.
 */
function getGrayscalePhotoSource(photo) {
  if (!photo || !photo.source) return null;
  if (photo._grayCanvas) return photo._grayCanvas;

  const gw = photo.width;
  const gh = photo.height;
  const grayCanvas = document.createElement('canvas');
  grayCanvas.width = gw;
  grayCanvas.height = gh;
  const gctx = grayCanvas.getContext('2d');
  if (!gctx) return photo.source;

  gctx.drawImage(photo.source, 0, 0, gw, gh);
  try {
    const imgData = gctx.getImageData(0, 0, gw, gh);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      d[i] = lum;
      d[i + 1] = lum;
      d[i + 2] = lum;
    }
    gctx.putImageData(imgData, 0, 0);
  } catch {
    if ('filter' in gctx) {
      gctx.clearRect(0, 0, gw, gh);
      gctx.filter = 'grayscale(100%)';
      gctx.drawImage(photo.source, 0, 0, gw, gh);
      gctx.filter = 'none';
    }
  }

  photo._grayCanvas = grayCanvas;
  return grayCanvas;
}

/**
 * Render split color/B&W composition (Frame 4):
 * - Outside colorBox: Black & White (grayscale)
 * - Inside colorBox (cutout window): Full Color
 */
export function renderSplitColorComposition(ctx, photo, frameImage, transform, colorBox, badgeText = null, canvasDims = null) {
  const cw = canvasDims?.width || CANVAS_WIDTH;
  const ch = canvasDims?.height || CANVAS_HEIGHT;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (photo && photo.source) {
    const s = getPhotoScale(photo, transform.zoom, cw, ch);
    const rad = (transform.rotationDeg * Math.PI) / 180;
    const sx = s * (transform.flipX ? -1 : 1);
    const sy = s * (transform.flipY ? -1 : 1);
    const graySrc = getGrayscalePhotoSource(photo);

    // Layer 1: Full-canvas Black & White
    ctx.save();
    ctx.translate(transform.x, transform.y);
    ctx.rotate(rad);
    ctx.scale(sx, sy);
    ctx.drawImage(graySrc, -photo.width / 2, -photo.height / 2, photo.width, photo.height);
    ctx.restore();

    // Layer 2: Clipped Full Color inside maroon frame bounds
    ctx.save();
    ctx.beginPath();
    ctx.rect(colorBox.x, colorBox.y, colorBox.width, colorBox.height);
    ctx.clip();
    ctx.translate(transform.x, transform.y);
    ctx.rotate(rad);
    ctx.scale(sx, sy);
    ctx.drawImage(photo.source, -photo.width / 2, -photo.height / 2, photo.width, photo.height);
    ctx.restore();
  }

  if (frameImage) {
    ctx.drawImage(frameImage, 0, 0, cw, ch);
  }
  if (badgeText) {
    const badgeCfg = ch === CANVAS_HEIGHT_4X5 ? FRAME_5_BADGES_4X5 : FRAME_5_BADGES;
    renderFrameBadgeText(ctx, badgeText, badgeCfg);
  }
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Render 4-slot collage (Frame 3): each slot clips its own photo behind the frame.
 * When showGuides is true (live preview only), draws subtle slot labels & active highlight.
 */
export function renderCollageComposition(
  ctx,
  slots,
  frameImage,
  activeSlotIndex,
  showGuides,
  slotDefs = FRAME_3_SLOTS,
  canvasDims = null,
) {
  const cw = canvasDims?.width || CANVAS_WIDTH;
  const ch = canvasDims?.height || CANVAS_HEIGHT;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  for (let i = 0; i < slotDefs.length; i += 1) {
    const slot = slotDefs[i];
    const slotState = slots[i];
    if (!slotState || !slotState.photo || !slotState.photo.source) continue;

    const { photo, transform } = slotState;
    const s = getSlotPhotoScale(photo, slot, transform.zoom);
    const rad = (transform.rotationDeg * Math.PI) / 180;

    ctx.save();
    ctx.beginPath();
    ctx.rect(slot.x, slot.y, slot.width, slot.height);
    ctx.clip();

    ctx.translate(transform.x, transform.y);
    ctx.rotate(rad);
    ctx.scale(s * (transform.flipX ? -1 : 1), s * (transform.flipY ? -1 : 1));
    ctx.drawImage(photo.source, -photo.width / 2, -photo.height / 2, photo.width, photo.height);
    ctx.restore();
  }

  if (frameImage) {
    ctx.drawImage(frameImage, 0, 0, cw, ch);
  }

  if (showGuides) {
    for (let i = 0; i < slotDefs.length; i += 1) {
      const slot = slotDefs[i];
      const slotState = slots[i];
      const isActive = i === activeSlotIndex;
      const isEmpty = !slotState || !slotState.photo;

      if (isEmpty) {
        ctx.save();
        ctx.fillStyle = isActive ? 'rgba(7, 71, 51, 0.14)' : 'rgba(255, 244, 222, 0.45)';
        ctx.fillRect(slot.x + 16, slot.y + 16, slot.width - 32, slot.height - 32);

        const cx = slot.x + slot.width / 2;
        const cy = slot.y + slot.height / 2;
        drawRoundedRectPath(ctx, cx - 88, cy - 32, 176, 64, 32);
        ctx.fillStyle = isActive ? '#074735' : 'rgba(255, 253, 248, 0.94)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = isActive ? '#F2B94B' : 'rgba(7, 71, 51, 0.32)';
        ctx.stroke();

        ctx.fillStyle = isActive ? '#FBE8B2' : '#074735';
        ctx.font = '700 26px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`+ ${slot.label}`, cx, cy);
        ctx.restore();
      } else if (isActive) {
        ctx.save();
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#F2B94B';
        ctx.strokeRect(slot.x + 12, slot.y + 12, slot.width - 24, slot.height - 24);
        ctx.restore();
      }
    }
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
export function exportCompositionPngSync(
  photoOrSlots,
  frameImage,
  transform,
  colorBox = null,
  badgeText = null,
  canvasDims = null,
  slotDefs = FRAME_3_SLOTS,
) {
  const cw = canvasDims?.width || CANVAS_WIDTH;
  const ch = canvasDims?.height || CANVAS_HEIGHT;
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = cw;
  exportCanvas.height = ch;
  const ctx = exportCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal membuat canvas ekspor.');
  }

  if (Array.isArray(photoOrSlots)) {
    renderCollageComposition(ctx, photoOrSlots, frameImage, -1, false, slotDefs, canvasDims);
  } else if (colorBox) {
    renderSplitColorComposition(ctx, photoOrSlots, frameImage, transform, colorBox, badgeText, canvasDims);
  } else {
    renderComposition(ctx, photoOrSlots, frameImage, transform, badgeText, canvasDims);
  }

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
export function exportCompositionPng(
  photoOrSlots,
  frameImage,
  transform,
  colorBox = null,
  badgeText = null,
  canvasDims = null,
  slotDefs = FRAME_3_SLOTS,
) {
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

      if (Array.isArray(photoOrSlots)) {
        renderCollageComposition(ctx, photoOrSlots, frameImage, -1, false, slotDefs, canvasDims);
      } else if (colorBox) {
        renderSplitColorComposition(ctx, photoOrSlots, frameImage, transform, colorBox, badgeText, canvasDims);
      } else {
        renderComposition(ctx, photoOrSlots, frameImage, transform, badgeText, canvasDims);
      }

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
