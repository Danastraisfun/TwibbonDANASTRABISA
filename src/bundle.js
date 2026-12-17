/*! Pra Hall of Fame 2026 — Twibbon Studio (Classic Bundle for HTTP & file://) */
(function () {
  'use strict';

/* ==================== src/canvas-engine.js ==================== */
/**
 * Twibbon Canvas Compositing & Coverage Guard Engine
 * Logical coordinate space: 1080 × 1920 px (9:16 portrait)
 * Identical render pipeline for both live preview and HD PNG export.
 */

const CANVAS_WIDTH = 1080;
const CANVAS_HEIGHT = 1920;
const CANVAS_HEIGHT_4X5 = 1350;
const MASK_SCALE = 10; // 108 × 192 (or 108 × 135) analysis grid

function getCanvasDimensions(ratio = '9x16') {
  return {
    width: CANVAS_WIDTH,
    height: ratio === '4x5' ? CANVAS_HEIGHT_4X5 : CANVAS_HEIGHT,
  };
}

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3.0;
const ROTATION_MIN = -180;
const ROTATION_MAX = 180;
const POS_X_MIN = -CANVAS_WIDTH;
const POS_X_MAX = CANVAS_WIDTH * 2;
const POS_Y_MIN = -CANVAS_HEIGHT;
const POS_Y_MAX = CANVAS_HEIGHT * 2;

const MAX_ALLOWED_UNCOVERED_RATIO = 0.004; // 0.4% tolerance for hairline anti-aliasing

/**
 * Maroon card bounding box for Frame 4 (1080 × 1920):
 * Outside this box renders Black & White; inside cutout renders Full Color.
 */
const FRAME_4_COLOR_BOX = { x: 38, y: 384, width: 1008, height: 1157 };
const FRAME_4_COLOR_BOX_4X5 = { x: 127, y: 203, width: 823, height: 945 };

/**
 * Editable badge text coordinates for Frame 5 (1080 × 1920 & 1080 × 1350).
 */
const FRAME_5_BADGES = {
  line1: { x: 540, y: 1468, maxWidth: 700, fontSize: 42, minFontSize: 22, color: '#881326' },
  line2: { x: 540, y: 1578, maxWidth: 560, fontSize: 28, minFontSize: 16, color: '#074735' },
};
const FRAME_5_BADGES_4X5 = {
  line1: { x: 540, y: 1053, maxWidth: 700, fontSize: 40, minFontSize: 22, color: '#881326' },
  line2: { x: 540, y: 1131, maxWidth: 560, fontSize: 26, minFontSize: 16, color: '#074735' },
};

/**
 * Exact 4 photo window slots for Frame 3 (9:16 & 4:5 logical coordinates).
 * Each box includes a 6px bleed under the opaque frame border.
 */
const FRAME_3_SLOTS = [
  { id: 0, label: 'Foto 1', x: 66, y: 418, width: 456, height: 528 },
  { id: 1, label: 'Foto 2', x: 558, y: 150, width: 456, height: 572 },
  { id: 2, label: 'Foto 3', x: 66, y: 974, width: 456, height: 508 },
  { id: 3, label: 'Foto 4', x: 558, y: 754, width: 456, height: 572 },
];
const FRAME_3_SLOTS_4X5 = [
  { id: 0, label: 'Foto 1', x: 110, y: 294, width: 413, height: 311 },
  { id: 1, label: 'Foto 2', x: 562, y: 129, width: 411, height: 369 },
  { id: 2, label: 'Foto 3', x: 108, y: 633, width: 414, height: 312 },
  { id: 3, label: 'Foto 4', x: 560, y: 527, width: 413, height: 341 },
];

function createDefaultSlotTransform(slot) {
  return {
    x: slot.x + slot.width / 2,
    y: slot.y + slot.height / 2,
    zoom: 1,
    rotationDeg: 0,
    flipX: false,
    flipY: false,
  };
}

function getSlotPhotoScale(photo, slot, zoom) {
  const baseScale = Math.max(slot.width / photo.width, slot.height / photo.height);
  return baseScale * zoom;
}

function createDefaultTransform(canvasWidth = CANVAS_WIDTH, canvasHeight = CANVAS_HEIGHT) {
  return {
    x: canvasWidth / 2,
    y: canvasHeight / 2,
    zoom: 1,
    rotationDeg: 0,
    flipX: false,
    flipY: false,
  };
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function clampTransform(t) {
  return {
    x: clamp(t.x, POS_X_MIN, POS_X_MAX),
    y: clamp(t.y, POS_Y_MIN, POS_Y_MAX),
    zoom: clamp(t.zoom, ZOOM_MIN, ZOOM_MAX),
    rotationDeg: clamp(t.rotationDeg, ROTATION_MIN, ROTATION_MAX),
    flipX: Boolean(t.flipX),
    flipY: Boolean(t.flipY),
  };
}

function normalizeRotationDeg(deg) {
  let normalized = ((deg + 180) % 360 + 360) % 360 - 180;
  if (normalized === -180 && deg > 0) normalized = 180;
  return Math.round(normalized);
}

/**
 * Compute base cover scale so default zoom=1 fills 1080 × 1920 completely.
 */
function getPhotoScale(photo, zoom, canvasWidth = CANVAS_WIDTH, canvasHeight = CANVAS_HEIGHT) {
  const baseScale = Math.max(canvasWidth / photo.width, canvasHeight / photo.height);
  return baseScale * zoom;
}

/**
 * Render photo behind fixed frame onto a CanvasRenderingContext2D.
 * No checkerboard, no UI overlays, no watermarks — pure artwork composition.
 */
function renderFrameBadgeText(ctx, badgeText, badgeConfig = FRAME_5_BADGES) {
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

function renderComposition(ctx, photo, frameImage, transform, badgeText = null, canvasDims = null) {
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
function renderSplitColorComposition(ctx, photo, frameImage, transform, colorBox, badgeText = null, canvasDims = null) {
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
function renderCollageComposition(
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
function checkPhotoCoverage(photo, maskPoints, transform, canvasDims = null) {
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
function exportCompositionPngSync(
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
function exportCompositionPng(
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


/* ==================== src/frames.js ==================== */
/**
 * Frame Configuration Loader & Asset Validator
 * Dynamically loads frames from config/frames.json and validates:
 * - enabled flag
 * - valid PNG decode
 * - exact 1080 × 1920 dimensions
 * - genuine alpha transparency + primary photo window mask extraction
 */

const EXPECTED_WIDTH = CANVAS_WIDTH;
const EXPECTED_HEIGHT = CANVAS_HEIGHT;
const EXPECTED_HEIGHT_4X5 = CANVAS_HEIGHT_4X5;
const MIN_TRANSPARENT_RATIO = 0.03; // At least 3% genuine transparent area for a photo window

let fileBundle9x16Promise = null;
let fileBundle4x5Promise = null;

function loadFileBundle9x16() {
  if (typeof window !== 'undefined' && window.FILE_PROTOCOL_FRAMES) {
    return Promise.resolve(window.FILE_PROTOCOL_FRAMES);
  }
  if (fileBundle9x16Promise) return fileBundle9x16Promise;
  fileBundle9x16Promise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = './src/bundle-9x16.js';
    script.onload = () => resolve(window.FILE_PROTOCOL_FRAMES || {});
    script.onerror = () => resolve({});
    document.head.appendChild(script);
  });
  return fileBundle9x16Promise;
}

function loadFileBundle4x5() {
  if (typeof window !== 'undefined' && window.FILE_PROTOCOL_FRAMES_4X5) {
    return Promise.resolve(window.FILE_PROTOCOL_FRAMES_4X5);
  }
  if (fileBundle4x5Promise) return fileBundle4x5Promise;
  fileBundle4x5Promise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = './src/bundle-4x5.js';
    script.onload = () => resolve(window.FILE_PROTOCOL_FRAMES_4X5 || {});
    script.onerror = () => resolve({});
    document.head.appendChild(script);
  });
  return fileBundle4x5Promise;
}

const FALLBACK_SLOTS = [
  { id: 'frame-05', label: 'Frame 1', src: './assets/frames/frame-05.png', thumb: './assets/frames/thumbs/frame-05.webp', src4x5: './assets/frames/4x5/frame-05.png', width: 1080, height: 1920, enabled: true },
  { id: 'frame-01', label: 'Frame 2', src: './assets/frames/frame-01.png', thumb: './assets/frames/thumbs/frame-01.webp', src4x5: './assets/frames/4x5/frame-01.png', width: 1080, height: 1920, enabled: true },
  { id: 'frame-02', label: 'Frame 3', src: './assets/frames/frame-02.png', thumb: './assets/frames/thumbs/frame-02.webp', src4x5: './assets/frames/4x5/frame-02.png', width: 1080, height: 1920, enabled: true },
  { id: 'frame-03', label: 'Frame 4', src: './assets/frames/frame-03.png', thumb: './assets/frames/thumbs/frame-03.webp', src4x5: './assets/frames/4x5/frame-03.png', width: 1080, height: 1920, enabled: true },
  { id: 'frame-04', label: 'Frame 5', src: './assets/frames/frame-04.png', thumb: './assets/frames/thumbs/frame-04.webp', src4x5: './assets/frames/4x5/frame-04.png', width: 1080, height: 1920, enabled: true },
];

/**
 * Resolve asset path relative to the document base URL (never a nested hash route).
 */
function resolveAssetUrl(relativePath) {
  return new URL(relativePath, document.baseURI).href;
}

/**
 * Load an HTMLImageElement and verify it decodes properly.
 */
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
        resolve(img);
      } catch {
        // decode() may reject on some browsers even when onload succeeded with valid pixels
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve(img);
        } else {
          reject(new Error('Gagal mendekode gambar frame.'));
        }
      }
    };
    img.onerror = () => reject(new Error('File frame tidak ditemukan atau rusak.'));
    img.src = url;
  });
}

/**
 * Analyze frame alpha channel at 1/10 scale (108 × 192):
 * 1) Confirms genuine alpha transparency exists.
 * 2) Finds significant transparent connected components (the photo window(s))
 *    so tiny anti-aliased edge transparency does not falsely trigger coverage warnings.
 */
function analyzeFrameAlpha(img, expectedWidth = EXPECTED_WIDTH, expectedHeight = EXPECTED_HEIGHT) {
  const maskW = Math.round(expectedWidth / MASK_SCALE);
  const maskH = Math.round(expectedHeight / MASK_SCALE);
  const canvas = document.createElement('canvas');
  canvas.width = maskW;
  canvas.height = maskH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context tidak tersedia.');
  }

  ctx.clearRect(0, 0, maskW, maskH);
  ctx.drawImage(img, 0, 0, maskW, maskH);

  let imageData;
  try {
    imageData = ctx.getImageData(0, 0, maskW, maskH);
  } catch {
    if (window.location.protocol === 'file:') {
      return {
        hasAlphaWindow: true,
        transparentRatio: 0.4,
        points: new Float32Array(0),
      };
    }
    throw new Error('Aset frame tidak same-origin atau tidak dapat dibaca.');
  }

  const data = imageData.data;
  const totalPixels = maskW * maskH;
  const isTransparent = new Uint8Array(totalPixels);
  let transparentCount = 0;

  for (let i = 0; i < totalPixels; i += 1) {
    const alpha = data[i * 4 + 3];
    if (alpha < 200) {
      isTransparent[i] = 1;
      transparentCount += 1;
    }
  }

  const transparentRatio = transparentCount / totalPixels;
  if (transparentRatio < MIN_TRANSPARENT_RATIO) {
    return {
      hasAlphaWindow: false,
      transparentRatio,
      points: [],
    };
  }

  // Extract connected components of transparent pixels and keep primary photo window(s)
  // (>= 2% of total canvas area) so decorative hairline transparency is ignored.
  const visited = new Uint8Array(totalPixels);
  const components = [];
  const queue = new Int32Array(totalPixels);

  for (let start = 0; start < totalPixels; start += 1) {
    if (!isTransparent[start] || visited[start]) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visited[start] = 1;
    const pixels = [];

    while (head < tail) {
      const idx = queue[head++];
      pixels.push(idx);
      const x = idx % maskW;
      const y = (idx - x) / maskW;

      if (x > 0) {
        const left = idx - 1;
        if (isTransparent[left] && !visited[left]) {
          visited[left] = 1;
          queue[tail++] = left;
        }
      }
      if (x < maskW - 1) {
        const right = idx + 1;
        if (isTransparent[right] && !visited[right]) {
          visited[right] = 1;
          queue[tail++] = right;
        }
      }
      if (y > 0) {
        const up = idx - maskW;
        if (isTransparent[up] && !visited[up]) {
          visited[up] = 1;
          queue[tail++] = up;
        }
      }
      if (y < maskH - 1) {
        const down = idx + maskW;
        if (isTransparent[down] && !visited[down]) {
          visited[down] = 1;
          queue[tail++] = down;
        }
      }
    }

    components.push(pixels);
  }

  components.sort((a, b) => b.length - a.length);
  const minRegionSize = Math.floor(totalPixels * 0.02);
  const significantRegions = components.filter((comp) => comp.length >= minRegionSize);
  const activeRegions = significantRegions.length > 0 ? significantRegions : components.slice(0, 1);

  // Convert mask indices to logical canvas coordinates (center of each sampled cell)
  // Erode 1 cell from boundary to avoid anti-aliased edge false positives
  const regionSet = new Uint8Array(totalPixels);
  for (const comp of activeRegions) {
    for (let i = 0; i < comp.length; i += 1) {
      regionSet[comp[i]] = 1;
    }
  }

  const points = [];
  for (let y = 0; y < maskH; y += 1) {
    for (let x = 0; x < maskW; x += 1) {
      const idx = y * maskW + x;
      if (!regionSet[idx]) continue;

      // Check if interior or border pixel; keep interior points for crisp coverage check
      const isInterior =
        x > 0 &&
        x < maskW - 1 &&
        y > 0 &&
        y < maskH - 1 &&
        regionSet[idx - 1] &&
        regionSet[idx + 1] &&
        regionSet[idx - maskW] &&
        regionSet[idx + maskW];

      if (isInterior) {
        points.push((x + 0.5) * MASK_SCALE, (y + 0.5) * MASK_SCALE);
      }
    }
  }

  // Fallback if transparent area is narrow
  if (points.length === 0) {
    for (let i = 0; i < totalPixels; i += 1) {
      if (regionSet[i]) {
        const x = i % maskW;
        const y = (i - x) / maskW;
        points.push((x + 0.5) * MASK_SCALE, (y + 0.5) * MASK_SCALE);
      }
    }
  }

  return {
    hasAlphaWindow: true,
    transparentRatio,
    points: new Float32Array(points),
  };
}

/**
 * Fetch config/frames.json and validate every frame slot in parallel.
 */
async function loadAndValidateFrames() {
  let rawConfigs = FALLBACK_SLOTS;

  try {
    const configUrl = resolveAssetUrl('./config/frames.json');
    const response = await fetch(configUrl, { cache: 'no-cache' });
    if (response.ok) {
      const parsed = await response.json();
      if (Array.isArray(parsed) && parsed.length > 0) {
        rawConfigs = parsed;
      }
    }
  } catch {
    // Use fallback slot definitions so UI still renders clean unavailable slots
  }

  const results = rawConfigs.map((item, index) => {
    const id = typeof item?.id === 'string' && item.id.trim() ? item.id.trim() : `frame-0${index + 1}`;
    const label =
      typeof item?.label === 'string' && item.label.trim() ? item.label.trim() : `Frame ${index + 1}`;
    const src = typeof item?.src === 'string' ? item.src.trim() : '';
    const rawThumb = typeof item?.thumb === 'string' ? item.thumb.trim() : '';
    const rawSrc4x5 = typeof item?.src4x5 === 'string' ? item.src4x5.trim() : '';
    const src4x5 = rawSrc4x5 ? resolveAssetUrl(rawSrc4x5) : '';
    const width = Number(item?.width) || EXPECTED_WIDTH;
    const height = Number(item?.height) || EXPECTED_HEIGHT;
    const enabled = item?.enabled !== false;

    if (!enabled || !src) {
      return {
        id,
        label,
        src,
        thumbSrc: '',
        src4x5,
        width,
        height,
        enabled: false,
        status: 'unavailable',
        reason: 'Template dinonaktifkan atau belum dikonfigurasi.',
        image: null,
        mask: null,
        _loading9x16: null,
        image4x5: null,
        mask4x5: null,
        _loading4x5: null,
      };
    }

    const resolvedUrl = resolveAssetUrl(src);
    const thumbSrc = rawThumb ? resolveAssetUrl(rawThumb) : resolvedUrl;

    return {
      id,
      label,
      src: resolvedUrl,
      thumbSrc,
      src4x5,
      width: EXPECTED_WIDTH,
      height: EXPECTED_HEIGHT,
      enabled: true,
      status: 'ready',
      reason: '',
      image: null,
      mask: null,
      _loading9x16: null,
      image4x5: null,
      mask4x5: null,
      _loading4x5: null,
    };
  });

  return results;
}

/**
 * Lazily load and validate a frame's full 9:16 (1080 × 1920) PNG on demand.
 */
async function ensureFrameLoaded(frame) {
  if (!frame || !frame.src) return null;
  if (frame.image) return frame.image;
  if (frame._loading9x16) return frame._loading9x16;

  frame._loading9x16 = (async () => {
    try {
      const isFileProtocol = window.location.protocol === 'file:';
      let inlineDataUrl = null;
      if (isFileProtocol) {
        const bundleMap = await loadFileBundle9x16();
        inlineDataUrl = bundleMap?.[frame.id] || null;
      }
      const img = await loadImage(inlineDataUrl || frame.src);
      if (img.naturalWidth !== EXPECTED_WIDTH || img.naturalHeight !== EXPECTED_HEIGHT) {
        frame.status = 'unavailable';
        frame.reason = `Dimensi frame harus ${EXPECTED_WIDTH} × ${EXPECTED_HEIGHT} px.`;
        return null;
      }
      const analysis = analyzeFrameAlpha(img);
      if (!analysis.hasAlphaWindow) {
        frame.status = 'unavailable';
        frame.reason = 'Frame tidak memiliki area transparan (alpha PNG).';
        return null;
      }
      frame.image = img;
      frame.mask = analysis.points;
      return img;
    } catch (err) {
      frame.status = 'unavailable';
      frame.reason = err instanceof Error ? err.message : 'Template belum tersedia.';
      return null;
    } finally {
      frame._loading9x16 = null;
    }
  })();

  return frame._loading9x16;
}

/**
 * Lazily load and validate a frame's 4:5 (1080 × 1350) variant on demand.
 */
async function ensureFrame4x5Loaded(frame) {
  if (!frame || !frame.src4x5) return null;
  if (frame.image4x5) return frame.image4x5;
  if (frame._loading4x5) return frame._loading4x5;

  frame._loading4x5 = (async () => {
    try {
      const isFileProtocol = window.location.protocol === 'file:';
      let inlineDataUrl = null;
      if (isFileProtocol) {
        const bundleMap = await loadFileBundle4x5();
        inlineDataUrl = bundleMap?.[frame.id] || null;
      }
      const img = await loadImage(inlineDataUrl || frame.src4x5);
      if (img.naturalWidth !== EXPECTED_WIDTH || img.naturalHeight !== EXPECTED_HEIGHT_4X5) {
        return null;
      }
      const analysis = analyzeFrameAlpha(img, EXPECTED_WIDTH, EXPECTED_HEIGHT_4X5);
      if (!analysis.hasAlphaWindow) {
        return null;
      }
      frame.image4x5 = img;
      frame.mask4x5 = analysis.points;
      return img;
    } catch {
      return null;
    } finally {
      frame._loading4x5 = null;
    }
  })();

  return frame._loading4x5;
}


/* ==================== src/photo.js ==================== */
/**
 * Local Photo Validator & Orientation-Safe Decoder
 * - Accepts JPG, JPEG, PNG, WebP only (verified via magic bytes + actual decode)
 * - Enforces 10 MB size limit
 * - Uses browser-native EXIF orientation once (no double rotation)
 * - Caps working dimensions to 4096 px longest edge without upscaling
 * - Zero network upload, zero browser storage
 */

const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_WORKING_EDGE = 4096;
const LOW_RES_THRESHOLD = 600;

class PhotoValidationError extends Error {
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
async function loadUserPhoto(file) {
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


/* ==================== src/app.js ==================== */
/**
 * HALL OF FAME 2027 — TWIBBON STUDIO
 * 3-Step Client-Side Wizard Application
 * Step 01: Choose Your Frame (#/)
 * Step 02: Upload & Customize (#/edit)
 * Step 03: Share Your Moment (#/share)
 */



const INSTAGRAM_HANDLE = '@dgc.isfun';

// Application Session State (in-memory only; zero server/storage persistence)
const state = {
  step: 'select', // 'select' | 'edit' | 'share'
  frames: [],
  framesLoaded: false,
  selectedFrameId: null,
  lastEditedFrameId: null,
  aspectRatio: '9x16', // '9x16' | '4x5'
  photo: null,
  transform: createDefaultTransform(),
  collageSlots: FRAME_3_SLOTS.map((slot) => ({
    photo: null,
    transform: createDefaultSlotTransform(slot),
  })),
  activeSlotIndex: 0,
  badgeText: { line1: '', line2: '' },
  coverageOk: false,
  outputBlob: null,
  outputUrl: null,
  outputFilename: '',
  busy: false,
  dialogFrameId: null,
};

// DOM References
const dom = {
  stepper: document.getElementById('wizard-stepper'),
  notice: document.getElementById('global-notice'),
  noticeText: document.getElementById('global-notice-text'),
  noticeClose: document.getElementById('global-notice-close'),

  // Screens
  screenSelect: document.getElementById('screen-select'),
  screenEdit: document.getElementById('screen-edit'),
  screenShare: document.getElementById('screen-share'),

  // Step 01
  frameGrid: document.getElementById('frame-grid'),
  framesUnavailableAlert: document.getElementById('frames-unavailable-alert'),
  selectHint: document.getElementById('select-hint'),
  btnContinue: document.getElementById('btn-continue'),

  // Step 02
  editorFrameLabel: document.getElementById('editor-frame-label'),
  btnRatio9x16: document.getElementById('btn-ratio-9x16'),
  btnRatio4x5: document.getElementById('btn-ratio-4x5'),
  canvasStage: document.getElementById('canvas-stage'),
  editorCanvas: document.getElementById('editor-canvas'),
  stageEmptyOverlay: document.getElementById('stage-empty-overlay'),
  btnStagePick: document.getElementById('btn-stage-pick'),
  stageBusyOverlay: document.getElementById('stage-busy-overlay'),
  stageBusyText: document.getElementById('stage-busy-text'),
  editorStageHint: document.getElementById('editor-stage-hint'),
  photoInput: document.getElementById('photo-input'),
  cameraFallbackInput: document.getElementById('camera-fallback-input'),
  btnUploadPhoto: document.getElementById('btn-upload-photo'),
  btnUploadLabel: document.getElementById('btn-upload-label'),
  btnOpenCamera: document.getElementById('btn-open-camera'),
  uploadError: document.getElementById('upload-error'),
  qualityHint: document.getElementById('quality-hint'),
  collageSlotBar: document.getElementById('collage-slot-bar'),
  collageSlotCount: document.getElementById('collage-slot-count'),
  collageSlotPills: Array.from(document.querySelectorAll('.collage-slot-pill')),
  mobileEditorTabs: Array.from(document.querySelectorAll('[data-editor-tab]')),
  editorPanels: Array.from(document.querySelectorAll('[data-editor-panel]')),
  zoomSlider: document.getElementById('zoom-slider'),
  zoomValue: document.getElementById('zoom-value'),
  btnZoomOut: document.getElementById('btn-zoom-out'),
  btnZoomIn: document.getElementById('btn-zoom-in'),
  btnFlipX: document.getElementById('btn-flip-x'),
  btnFlipY: document.getElementById('btn-flip-y'),
  badgeTextBox: document.getElementById('badge-text-box'),
  inputBadge1: document.getElementById('input-badge-1'),
  inputBadge2: document.getElementById('input-badge-2'),
  btnResetPos: document.getElementById('btn-reset-pos'),
  btnEditorShare: document.getElementById('btn-editor-share'),
  exportError: document.getElementById('export-error'),
  btnDownloadHd: document.getElementById('btn-download-hd'),
  btnDownloadLabel: document.getElementById('btn-download-label'),

  // Photo Source & Camera Modals
  photoSourceDialog: document.getElementById('photo-source-dialog'),
  sourceCloseBtn: document.getElementById('source-close-btn'),
  sourceUploadBtn: document.getElementById('source-upload-btn'),
  sourceCameraBtn: document.getElementById('source-camera-btn'),
  cameraDialog: document.getElementById('camera-dialog'),
  cameraVideo: document.getElementById('camera-video'),
  cameraStatus: document.getElementById('camera-status'),
  cameraError: document.getElementById('camera-error'),
  cameraCloseBtn: document.getElementById('camera-close-btn'),
  cameraSwitchBtn: document.getElementById('camera-switch-btn'),
  cameraCaptureBtn: document.getElementById('camera-capture-btn'),

  // Step 03
  sharePreviewFrame: document.getElementById('share-preview-frame'),
  sharePreviewImg: document.getElementById('share-preview-img'),
  sharePreviewNote: document.getElementById('share-preview-note'),
  igHandleField: document.getElementById('ig-handle-field'),
  btnCopyHandle: document.getElementById('btn-copy-handle'),
  copyFeedback: document.getElementById('copy-feedback'),
  btnNativeShare: document.getElementById('btn-native-share'),
  btnRedownload: document.getElementById('btn-redownload'),
  btnEditAgain: document.getElementById('btn-edit-again'),
  btnStartOver: document.getElementById('btn-start-over'),
  shareFeedback: document.getElementById('share-feedback'),

  // Lightbox Modal (FR-14)
  previewDialog: document.getElementById('frame-preview-dialog'),
  dialogFrameTitle: document.getElementById('dialog-frame-title'),
  dialogFrameImg: document.getElementById('dialog-frame-img'),
  dialogCloseBtn: document.getElementById('dialog-close-btn'),
  dialogSelectBtn: document.getElementById('dialog-select-btn'),

  // Studio Sidebar & Info Modal
  sidebarNavItems: Array.from(document.querySelectorAll('[data-nav-step]')),
  editorFrameVariants: document.getElementById('editor-frame-variants'),
  btnHelpModal: document.getElementById('btn-help-modal'),
  topbarHomeLink: document.getElementById('topbar-home-link'),
  btnSidebarInfo: document.getElementById('btn-sidebar-info'),
  btnMobileMenu: document.getElementById('btn-mobile-menu'),
  mobileMenuDialog: document.getElementById('mobile-menu-dialog'),
  mobileMenuClose: document.getElementById('mobile-menu-close'),
  mobileMenuGuide: document.getElementById('mobile-menu-guide'),
  infoDialog: document.getElementById('info-dialog'),
  infoCloseBtn: document.getElementById('info-close-btn'),
};

const editorCtx = dom.editorCanvas.getContext('2d');
let renderRafId = null;
let cameraStream = null;
let cameraFacingMode = 'user';

// Active pointers for drag + pinch-zoom
const activePointers = new Map();
let dragAnchor = null;
let pinchAnchor = null;

/* ==========================================================================
   HELPERS
   ========================================================================== */

function getSelectedFrame() {
  return state.frames.find((f) => f.id === state.selectedFrameId && f.status === 'ready') || null;
}

function showNotice(message) {
  dom.noticeText.textContent = message;
  dom.notice.hidden = false;
}

function hideNotice() {
  dom.notice.hidden = true;
  dom.noticeText.textContent = '';
}

function revokeOutput() {
  if (state.outputUrl) {
    URL.revokeObjectURL(state.outputUrl);
    state.outputUrl = null;
  }
  state.outputBlob = null;
  state.outputFilename = '';
  dom.sharePreviewImg.removeAttribute('src');
}

function setMobileEditorTab(tabName) {
  dom.mobileEditorTabs.forEach((btn) => {
    const active = btn.dataset.editorTab === tabName;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  dom.editorPanels.forEach((panel) => {
    panel.classList.toggle('is-mobile-active', panel.dataset.editorPanel === tabName);
  });
}

function getActiveDims() {
  return getCanvasDimensions(state.aspectRatio);
}

function getActiveCollageSlots() {
  return state.aspectRatio === '4x5' ? FRAME_3_SLOTS_4X5 : FRAME_3_SLOTS;
}

function getActiveFrameImage(frame) {
  if (!frame) return null;
  if (state.aspectRatio === '4x5') {
    return frame.image4x5 || frame.image;
  }
  return frame.image;
}

function isCollageFrame() {
  return state.selectedFrameId === 'frame-03';
}

function getActivePhoto() {
  if (isCollageFrame()) {
    return state.collageSlots[state.activeSlotIndex]?.photo || null;
  }
  return state.photo;
}

function getActiveTransform() {
  if (isCollageFrame()) {
    const slots = getActiveCollageSlots();
    return state.collageSlots[state.activeSlotIndex]?.transform || createDefaultSlotTransform(slots[0]);
  }
  return state.transform;
}

function getFilledCollageCount() {
  return state.collageSlots.filter((s) => Boolean(s.photo)).length;
}

function isEditorReadyForExport() {
  if (isCollageFrame()) {
    return getFilledCollageCount() === FRAME_3_SLOTS.length;
  }
  return Boolean(state.photo);
}

function isPhotoStillReferenced(target) {
  if (!target) return false;
  if (state.photo === target) return true;
  return state.collageSlots.some((s) => s.photo === target);
}

function getActiveColorBox() {
  if (state.selectedFrameId !== 'frame-04') return null;
  return state.aspectRatio === '4x5' ? FRAME_4_COLOR_BOX_4X5 : FRAME_4_COLOR_BOX;
}

function getActiveBadgeText() {
  return state.selectedFrameId === 'frame-05' ? state.badgeText : null;
}

async function setAspectRatio(nextRatio) {
  const normalized = nextRatio === '4x5' ? '4x5' : '9x16';
  if (state.aspectRatio === normalized) return;
  state.aspectRatio = normalized;
  const is4x5 = normalized === '4x5';
  const dims = getActiveDims();
  const activeSlots = getActiveCollageSlots();

  if (dom.btnRatio9x16) {
    dom.btnRatio9x16.classList.toggle('is-active', !is4x5);
    dom.btnRatio9x16.setAttribute('aria-pressed', !is4x5 ? 'true' : 'false');
  }
  if (dom.btnRatio4x5) {
    dom.btnRatio4x5.classList.toggle('is-active', is4x5);
    dom.btnRatio4x5.setAttribute('aria-pressed', is4x5 ? 'true' : 'false');
  }

  dom.canvasStage.classList.toggle('is-4x5', is4x5);
  dom.editorCanvas.width = dims.width;
  dom.editorCanvas.height = dims.height;
  if (dom.sharePreviewFrame) {
    dom.sharePreviewFrame.classList.toggle('is-4x5', is4x5);
  }
  if (dom.sharePreviewNote) {
    dom.sharePreviewNote.textContent = is4x5
      ? 'PNG 1080 × 1350 px (Feed IG 4:5) · Di perangkat iOS, tekan lama gambar untuk menyimpan.'
      : 'PNG 1080 × 1920 px · Di perangkat iOS, tekan lama gambar untuk menyimpan.';
  }

  dom.frameGrid.querySelectorAll('.frame-card[data-frame-id]').forEach((card) => {
    const frame = state.frames.find((f) => f.id === card.dataset.frameId);
    const media = card.querySelector('.frame-card__media');
    const img = card.querySelector('.frame-card__img');
    const sub = card.querySelector('.frame-card__placeholder-sub');
    if (media) media.classList.toggle('is-4x5', is4x5);
    if (img && frame) {
      img.src = is4x5 && frame.src4x5 ? frame.src4x5 : frame.src;
    }
    if (sub) {
      sub.textContent = is4x5 ? '4:5 · 1080 × 1350 px' : '9:16 · 1080 × 1920 px';
    }
  });

  state.transform = createDefaultTransform(dims.width, dims.height);
  state.collageSlots.forEach((slotState, idx) => {
    slotState.transform = createDefaultSlotTransform(activeSlots[idx]);
  });
  revokeOutput();

  const frame = getSelectedFrame();
  if (is4x5 && frame && !frame.image4x5) {
    await ensureFrame4x5Loaded(frame);
  }
  renderEditorVariants();
  scheduleCanvasRender();
  syncEditorControls();
}

function safeDisposePhoto(target) {
  if (target && !isPhotoStillReferenced(target)) {
    if (target._grayCanvas) {
      target._grayCanvas.width = 0;
      target._grayCanvas.height = 0;
      target._grayCanvas = null;
    }
    if (typeof target.dispose === 'function') {
      target.dispose();
    }
  }
}

function disposePhoto() {
  const toDispose = new Set();
  if (state.photo) toDispose.add(state.photo);
  state.photo = null;
  state.collageSlots.forEach((slotState, idx) => {
    if (slotState.photo) toDispose.add(slotState.photo);
    slotState.photo = null;
    slotState.transform = createDefaultSlotTransform(getActiveCollageSlots()[idx]);
  });
  state.activeSlotIndex = 0;
  toDispose.forEach((p) => {
    if (typeof p.dispose === 'function') p.dispose();
  });
}

function setBusy(isBusy, label = '') {
  state.busy = isBusy;
  dom.stageBusyOverlay.hidden = !isBusy;
  dom.stageBusyText.textContent = label || 'Memproses...';
  syncEditorControls();
}

function createSvgIcon(paths, viewBox = '0 0 20 20') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

/* ==========================================================================
   ROUTING & STEP TRANSITIONS
   ========================================================================== */

function getHashStep() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (hash === 'edit') return 'edit';
  if (hash === 'share') return 'share';
  return 'select';
}

function setHashForStep(step, replace = false) {
  const targetHash = step === 'select' ? '#/' : `#/${step}`;
  if (window.location.hash === targetHash) return;
  if (replace && typeof history.replaceState === 'function') {
    history.replaceState(null, '', targetHash);
  } else {
    window.location.hash = targetHash;
  }
}

function goToStep(targetStep, { syncHash = true, replaceHash = false, notice = '' } = {}) {
  // Enforce entry guards (PRD Section 4)
  if (targetStep === 'edit' && !getSelectedFrame()) {
    const guardNotice = notice || 'Pilih frame terlebih dahulu sebelum mengunggah foto.';
    goToStep('select', { syncHash: true, replaceHash: true, notice: guardNotice });
    return;
  }

  if (targetStep === 'share' && (!state.outputBlob || !state.outputUrl)) {
    const guardNotice = notice || 'Selesaikan pembuatan Twibbon terlebih dahulu sebelum membagikan.';
    goToStep('select', { syncHash: true, replaceHash: true, notice: guardNotice });
    return;
  }

  if (notice) showNotice(notice);
  else hideNotice();

  state.step = targetStep;

  dom.screenSelect.hidden = targetStep !== 'select';
  dom.screenEdit.hidden = targetStep !== 'edit';
  dom.screenShare.hidden = targetStep !== 'share';

  if (syncHash) {
    setHashForStep(targetStep, replaceHash);
  }

  syncStepper();

  if (targetStep === 'edit') {
    onEnterEditStep();
  } else if (targetStep === 'share') {
    onEnterShareStep();
  }

  // Smoothly scroll top of workspace into view without jarring jumps
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function syncStepper() {
  const order = ['select', 'edit', 'share'];
  const currentIdx = order.indexOf(state.step);
  const items = dom.stepper.querySelectorAll('.stepper__item');

  items.forEach((item) => {
    const stepKey = item.dataset.step;
    const idx = order.indexOf(stepKey);
    const btn = item.querySelector('.stepper__btn');

    item.classList.remove('is-active', 'is-done');
    btn.removeAttribute('aria-current');

    if (idx === currentIdx) {
      item.classList.add('is-active');
      btn.setAttribute('aria-current', 'step');
      btn.disabled = true;
    } else if (idx < currentIdx) {
      item.classList.add('is-done');
      // Allow clicking completed prior steps cleanly
      btn.disabled = state.busy;
    } else {
      // Upcoming steps cannot be skipped (DESIGN.md Section 5)
      btn.disabled = true;
    }
  });

  // Sync left studio sidebar navigation
  if (dom.sidebarNavItems) {
    const hasFrame = Boolean(getSelectedFrame());
    const hasOutput = Boolean(state.outputBlob && state.outputUrl);
    dom.sidebarNavItems.forEach((btn) => {
      const target = btn.dataset.navStep;
      btn.classList.toggle('is-active', target === state.step);
      if (target === 'select') {
        btn.disabled = state.busy;
      } else if (target === 'edit') {
        btn.disabled = !hasFrame || state.busy;
      } else if (target === 'share') {
        btn.disabled = !hasOutput || state.busy;
      }
    });
  }
}

/* ==========================================================================
   STEP 01 — CHOOSE YOUR FRAME
   ========================================================================== */

function renderLoadingPlaceholders() {
  dom.frameGrid.textContent = '';
  for (let i = 1; i <= 3; i += 1) {
    const card = document.createElement('div');
    card.className = 'frame-card is-unavailable';
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', 'false');
    card.setAttribute('aria-disabled', 'true');

    const media = document.createElement('div');
    media.className = 'frame-card__media';

    const placeholder = document.createElement('div');
    placeholder.className = 'frame-card__placeholder';
    const spinner = document.createElement('span');
    spinner.className = 'spinner';
    const text = document.createElement('p');
    text.className = 'frame-card__placeholder-text';
    text.textContent = 'Memuat frame...';
    placeholder.append(spinner, text);
    media.appendChild(placeholder);

    const footer = document.createElement('div');
    footer.className = 'frame-card__footer';
    const label = document.createElement('span');
    label.className = 'frame-card__label';
    label.textContent = `Frame ${i}`;
    footer.appendChild(label);

    card.append(media, footer);
    dom.frameGrid.appendChild(card);
  }
}

function renderFrameCards() {
  dom.frameGrid.textContent = '';

  const readyFrames = state.frames.filter((f) => f.status === 'ready');
  dom.framesUnavailableAlert.hidden = readyFrames.length > 0;

  // Ensure focusable roving tabindex on the first selectable (or selected) card
  const selectedReady = getSelectedFrame();
  const focusableId = selectedReady ? selectedReady.id : readyFrames[0]?.id || null;

  state.frames.forEach((frame) => {
    const isReady = frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === frame.id;

    const card = document.createElement('div');
    card.className = 'frame-card';
    if (isSelected) card.classList.add('is-selected');
    if (!isReady) card.classList.add('is-unavailable');

    card.dataset.frameId = frame.id;
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    card.setAttribute('aria-disabled', isReady ? 'false' : 'true');
    card.setAttribute(
      'aria-label',
      isReady ? `${frame.label}, rasio 9 banding 16` : `${frame.label}, template belum tersedia`,
    );
    card.tabIndex = isReady && frame.id === focusableId ? 0 : -1;

    // 9:16 Media Preview
    const media = document.createElement('div');
    media.className = 'frame-card__media';

    if (isReady) {
      const img = document.createElement('img');
      img.className = 'frame-card__img';
      img.src = frame.thumbSrc || frame.src;
      img.alt = `Preview ${frame.label} Twibbon Hall of Fame 2027`;
      img.loading = 'eager';
      img.decoding = 'async';
      media.appendChild(img);

      // Selected Checkmark Badge
      const checkBadge = document.createElement('span');
      checkBadge.className = 'frame-card__check';
      checkBadge.setAttribute('aria-hidden', 'true');
      checkBadge.appendChild(createSvgIcon(['M4 10.5L8 14.5L16 5.5']));
      media.appendChild(checkBadge);

      // FR-14: Accessible larger preview button (stops propagation so it never opens upload)
      const zoomBtn = document.createElement('button');
      zoomBtn.type = 'button';
      zoomBtn.className = 'frame-card__zoom-btn';
      zoomBtn.setAttribute('aria-label', `Perbesar preview ${frame.label}`);
      zoomBtn.title = `Perbesar ${frame.label}`;
      zoomBtn.appendChild(
        createSvgIcon([
          'M13.5 13.5L17 17',
          'M9 4.5A4.5 4.5 0 1 0 9 13.5A4.5 4.5 0 1 0 9 4.5Z',
          'M9 7V11',
          'M7 9H11',
        ]),
      );
      zoomBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        openFramePreviewDialog(frame);
      });
      media.appendChild(zoomBtn);
    } else {
      const placeholder = document.createElement('div');
      placeholder.className = 'frame-card__placeholder';

      const iconWrap = document.createElement('span');
      iconWrap.className = 'frame-card__placeholder-icon';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.appendChild(
        createSvgIcon([
          'M4 3.5H16A1.5 1.5 0 0 1 17.5 5V15A1.5 1.5 0 0 1 16 16.5H4A1.5 1.5 0 0 1 2.5 15V5A1.5 1.5 0 0 1 4 3.5Z',
          'M6 13.5L9 10.5L11.5 12.5L14 9.5L16.5 13.5',
        ]),
      );

      const text = document.createElement('p');
      text.className = 'frame-card__placeholder-text';
      text.textContent = 'Template belum tersedia';

      const sub = document.createElement('p');
      sub.className = 'frame-card__placeholder-sub';
      sub.textContent = state.aspectRatio === '4x5' ? '4:5 · 1080 × 1350 px' : '9:16 · 1080 × 1920 px';

      placeholder.append(iconWrap, text, sub);
      media.appendChild(placeholder);
    }

    // Label outside image area
    const footer = document.createElement('div');
    footer.className = 'frame-card__footer';

    if (isReady) {
      const radioDot = document.createElement('span');
      radioDot.className = 'frame-card__radio';
      radioDot.setAttribute('aria-hidden', 'true');
      footer.appendChild(radioDot);
    }

    const labelEl = document.createElement('span');
    labelEl.className = 'frame-card__label';
    labelEl.textContent = frame.label;
    footer.appendChild(labelEl);

    card.append(media, footer);

    if (isReady) {
      card.addEventListener('pointerenter', () => {
        ensureFrameLoaded(frame);
      }, { once: true });
      card.addEventListener('click', () => selectFrame(frame.id, { autoAdvance: true }));
      card.addEventListener('keydown', (event) => handleFrameKeydown(event, frame.id));
    }

    dom.frameGrid.appendChild(card);
  });

  syncSelectControls();
}

function syncFrameSelectionUI() {
  const readyFrames = state.frames.filter((f) => f.status === 'ready');
  const selectedReady = getSelectedFrame();
  const focusableId = selectedReady ? selectedReady.id : readyFrames[0]?.id || null;

  dom.frameGrid.querySelectorAll('.frame-card[data-frame-id]').forEach((card) => {
    const id = card.dataset.frameId;
    const frame = state.frames.find((f) => f.id === id);
    const isReady = frame && frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === id;

    card.classList.toggle('is-selected', isSelected);
    card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    card.tabIndex = isReady && id === focusableId ? 0 : -1;
  });

  syncSelectControls();
}

function selectFrame(frameId, { autoAdvance = false } = {}) {
  const target = state.frames.find((f) => f.id === frameId && f.status === 'ready');
  if (!target) return;

  state.selectedFrameId = target.id;
  syncFrameSelectionUI();

  if (autoAdvance) {
    goToStep('edit');
    return;
  }

  // Keep keyboard focus on the newly selected card
  const selectedEl = dom.frameGrid.querySelector(`[data-frame-id="${CSS.escape(target.id)}"]`);
  if (selectedEl) {
    selectedEl.focus({ preventScroll: true });
  }
}

function handleFrameKeydown(event, currentId) {
  const readyFrames = state.frames.filter((f) => f.status === 'ready');
  if (readyFrames.length === 0) return;

  const idx = readyFrames.findIndex((f) => f.id === currentId);
  if (idx === -1) return;

  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    selectFrame(currentId, { autoAdvance: true });
    return;
  }

  let nextIdx = -1;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIdx = (idx + 1) % readyFrames.length;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIdx = (idx - 1 + readyFrames.length) % readyFrames.length;
  }

  if (nextIdx !== -1) {
    event.preventDefault();
    selectFrame(readyFrames[nextIdx].id, { autoAdvance: false });
  }
}

function syncSelectControls() {
  const selected = getSelectedFrame();
  const readyCount = state.frames.filter((f) => f.status === 'ready').length;

  dom.btnContinue.disabled = !selected;

  if (readyCount === 0) {
    dom.selectHint.textContent = 'Belum ada template frame yang aktif saat ini.';
  } else if (selected) {
    dom.selectHint.textContent = `${selected.label} dipilih. Klik Lanjutkan untuk mengunggah dan mengatur fotomu.`;
  } else {
    dom.selectHint.textContent = 'Pilih satu frame untuk melanjutkan.';
  }
}

/* FR-14: Accessible Preview Dialog */
function openFramePreviewDialog(frame) {
  state.dialogFrameId = frame.id;
  dom.dialogFrameTitle.textContent = `${frame.label} · 9:16`;
  dom.dialogFrameImg.src = frame.src;
  dom.dialogFrameImg.alt = `Preview penuh ${frame.label}`;
  if (typeof dom.previewDialog.showModal === 'function') {
    dom.previewDialog.showModal();
  } else {
    dom.previewDialog.setAttribute('open', '');
  }
}

function closeFramePreviewDialog() {
  if (typeof dom.previewDialog.close === 'function') {
    dom.previewDialog.close();
  } else {
    dom.previewDialog.removeAttribute('open');
  }
  state.dialogFrameId = null;
}

/* ==========================================================================
   STEP 02 — UPLOAD & CUSTOMIZE
   ========================================================================== */

function onEnterEditStep() {
  const frame = getSelectedFrame();
  if (!frame) return;

  dom.editorFrameLabel.textContent = frame.label.replace(/^Frame\s*/i, 'F');
  dom.exportError.hidden = true;
  dom.uploadError.hidden = true;

  // PRD Section 4:
  // If user returns from Step 1 with a DIFFERENT frame while keeping local photo,
  // reset transform to auto-fit for the new frame & invalidate previous export.
  // If same frame, preserve transform!
  if (state.lastEditedFrameId && state.lastEditedFrameId !== frame.id) {
    const dims = getActiveDims();
    const activeSlots = getActiveCollageSlots();
    if (frame.id === 'frame-03' && state.photo && getFilledCollageCount() === 0) {
      state.collageSlots[0].photo = state.photo;
      state.collageSlots[0].transform = createDefaultSlotTransform(activeSlots[0]);
      state.activeSlotIndex = 0;
    } else if (frame.id !== 'frame-03' && !state.photo) {
      const firstSlot = state.collageSlots.find((s) => Boolean(s.photo));
      if (firstSlot) state.photo = firstSlot.photo;
    }
    state.transform = createDefaultTransform(dims.width, dims.height);
    revokeOutput();
  }
  state.lastEditedFrameId = frame.id;

  if (state.aspectRatio === '4x5' && !frame.image4x5) {
    ensureFrame4x5Loaded(frame).then(() => {
      scheduleCanvasRender();
    });
  } else if (state.aspectRatio === '9x16' && !frame.image) {
    ensureFrameLoaded(frame).then(() => {
      scheduleCanvasRender();
    });
  }

  scheduleCanvasRender();
  renderEditorVariants();
  syncEditorControls();

  const shouldAutoPrompt = isCollageFrame() ? getFilledCollageCount() === 0 : !state.photo;
  if (shouldAutoPrompt) {
    openPhotoSourceDialog();
  }
}

function renderEditorVariants() {
  if (!dom.editorFrameVariants) return;
  dom.editorFrameVariants.textContent = '';

  state.frames.forEach((frame) => {
    const isReady = frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === frame.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'variant-thumb';
    if (isSelected) btn.classList.add('is-selected');
    btn.disabled = !isReady || state.busy;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    btn.setAttribute('aria-label', frame.label);

    if (isReady) {
      const img = document.createElement('img');
      img.src = state.aspectRatio === '4x5' && frame.src4x5 ? frame.src4x5 : (frame.thumbSrc || frame.src);
      img.alt = frame.label;
      img.className = 'variant-thumb__img';
      img.decoding = 'async';
      btn.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.className = 'variant-thumb__empty';
      span.textContent = frame.label;
      btn.appendChild(span);
    }

    const name = document.createElement('span');
    name.className = 'variant-thumb__label';
    name.textContent = frame.label;
    btn.appendChild(name);

    if (isReady) {
      btn.addEventListener('click', () => {
        if (state.busy || state.selectedFrameId === frame.id) return;
        state.selectedFrameId = frame.id;
        syncFrameSelectionUI();
        onEnterEditStep();
      });
    }

    dom.editorFrameVariants.appendChild(btn);
  });
}

/* ==========================================================================
   PHOTO SOURCE PICKER & LIVE CAMERA CAPTURE
   ========================================================================== */

function openPhotoSourceDialog() {
  if (!dom.photoSourceDialog || state.busy) return;
  if (typeof dom.photoSourceDialog.showModal === 'function') {
    if (!dom.photoSourceDialog.open) dom.photoSourceDialog.showModal();
  } else {
    dom.photoSourceDialog.setAttribute('open', '');
  }
}

function closePhotoSourceDialog() {
  if (!dom.photoSourceDialog) return;
  if (typeof dom.photoSourceDialog.close === 'function') {
    if (dom.photoSourceDialog.open) dom.photoSourceDialog.close();
  } else {
    dom.photoSourceDialog.removeAttribute('open');
  }
}

function stopCameraStream() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  if (dom.cameraVideo) {
    dom.cameraVideo.srcObject = null;
  }
}

async function startCameraStream() {
  stopCameraStream();
  dom.cameraError.hidden = true;
  dom.cameraCaptureBtn.disabled = true;
  dom.cameraStatus.textContent = 'Menyiapkan kamera...';
  dom.cameraStatus.hidden = false;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: cameraFacingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    cameraStream = stream;
    dom.cameraVideo.srcObject = stream;
    dom.cameraVideo.classList.toggle('is-mirrored', cameraFacingMode === 'user');
    await dom.cameraVideo.play();
    dom.cameraStatus.hidden = true;
    dom.cameraCaptureBtn.disabled = false;
  } catch {
    dom.cameraStatus.hidden = true;
    dom.cameraError.textContent =
      'Kamera tidak dapat diakses dari browser. Silakan izinkan akses kamera atau unggah foto.';
    dom.cameraError.hidden = false;
  }
}

function openCameraDialog() {
  if (state.busy) return;
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    dom.cameraFallbackInput.click();
    return;
  }

  if (typeof dom.cameraDialog.showModal === 'function') {
    if (!dom.cameraDialog.open) dom.cameraDialog.showModal();
  } else {
    dom.cameraDialog.setAttribute('open', '');
  }
  startCameraStream();
}

function closeCameraDialog() {
  stopCameraStream();
  if (!dom.cameraDialog) return;
  if (typeof dom.cameraDialog.close === 'function') {
    if (dom.cameraDialog.open) dom.cameraDialog.close();
  } else {
    dom.cameraDialog.removeAttribute('open');
  }
}

async function captureFromCamera() {
  if (!cameraStream || !dom.cameraVideo || dom.cameraVideo.videoWidth === 0) return;

  const vw = dom.cameraVideo.videoWidth;
  const vh = dom.cameraVideo.videoHeight;
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = vw;
  snapCanvas.height = vh;
  const ctx = snapCanvas.getContext('2d');
  if (!ctx) return;

  if (cameraFacingMode === 'user') {
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(dom.cameraVideo, 0, 0, vw, vh);

  dom.cameraCaptureBtn.disabled = true;
  const blob = await new Promise((resolve) => snapCanvas.toBlob(resolve, 'image/jpeg', 0.94));
  snapCanvas.width = 0;
  snapCanvas.height = 0;

  closeCameraDialog();

  if (!blob) return;
  const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
  await processSelectedPhotoFile(file);
}

function scheduleCanvasRender() {
  if (renderRafId !== null) return;
  renderRafId = window.requestAnimationFrame(() => {
    renderRafId = null;
    performCanvasRender();
  });
}

function performCanvasRender() {
  const frame = getSelectedFrame();
  if (!frame || !editorCtx) return;

  const dims = getActiveDims();
  const frameImg = getActiveFrameImage(frame);
  const slotDefs = getActiveCollageSlots();

  if (isCollageFrame()) {
    renderCollageComposition(editorCtx, state.collageSlots, frameImg, state.activeSlotIndex, true, slotDefs, dims);
  } else if (getActiveColorBox()) {
    renderSplitColorComposition(editorCtx, state.photo, frameImg, state.transform, getActiveColorBox(), null, dims);
  } else {
    renderComposition(editorCtx, state.photo, frameImg, state.transform, getActiveBadgeText(), dims);
  }

  dom.btnDownloadHd.disabled = !isEditorReadyForExport() || state.busy;
}

function syncEditorControls() {
  const collage = isCollageFrame();
  const activePhoto = getActivePhoto();
  const activeTransform = getActiveTransform();
  const hasPhoto = Boolean(activePhoto);
  const allReady = isEditorReadyForExport();
  const controlsDisabled = !hasPhoto || state.busy;

  if (dom.collageSlotBar) {
    dom.collageSlotBar.hidden = !collage;
  }
  if (collage) {
    const filled = getFilledCollageCount();
    if (dom.collageSlotCount) {
      dom.collageSlotCount.textContent = `${filled}/${FRAME_3_SLOTS.length} terisi`;
    }
    dom.collageSlotPills.forEach((pill) => {
      const idx = Number(pill.dataset.slotIndex);
      const isSelected = idx === state.activeSlotIndex;
      const isFilled = Boolean(state.collageSlots[idx]?.photo);
      pill.classList.toggle('is-active', isSelected);
      pill.classList.toggle('is-filled', isFilled);
      pill.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    });
  }

  dom.stageEmptyOverlay.hidden = collage || hasPhoto;
  dom.canvasStage.classList.toggle('has-photo', hasPhoto || collage);
  dom.btnUploadPhoto.disabled = state.busy;
  dom.btnOpenCamera.disabled = state.busy;
  const activeSlotLabel = collage ? FRAME_3_SLOTS[state.activeSlotIndex].label : 'Foto';
  dom.btnUploadLabel.textContent = hasPhoto
    ? collage ? `Ganti ${activeSlotLabel}` : 'Ganti Foto'
    : collage ? `Upload ${activeSlotLabel}` : 'Upload Foto';

  dom.editorStageHint.hidden = !(hasPhoto || collage);
  if (collage && !allReady) {
    const filled = getFilledCollageCount();
    dom.editorStageHint.textContent = `Pilih ${FRAME_3_SLOTS.length - filled} foto lagi (${filled}/4) · Klik kotak di preview`;
  } else if (hasPhoto) {
    dom.editorStageHint.textContent = 'Geser atau cubit foto agar pas dengan frame.';
  }

  dom.qualityHint.hidden = !(hasPhoto && activePhoto.lowResWarning);
  if (hasPhoto && activePhoto.lowResWarning) {
    const dims = getActiveDims();
    dom.qualityHint.textContent =
      `Resolusi foto cukup kecil; hasil akhir tetap berukuran ${dims.width} × ${dims.height} px.`;
  }

  // Zoom UI
  const zoomPct = Math.round(activeTransform.zoom * 100);
  dom.zoomSlider.value = String(zoomPct);
  dom.zoomValue.textContent = `${zoomPct}%`;
  dom.zoomSlider.disabled = controlsDisabled;
  dom.btnZoomOut.disabled = controlsDisabled || activeTransform.zoom <= ZOOM_MIN + 0.001;
  dom.btnZoomIn.disabled = controlsDisabled || activeTransform.zoom >= ZOOM_MAX - 0.001;

  // Flip UI
  if (dom.btnFlipX) {
    const fx = Boolean(activeTransform.flipX);
    dom.btnFlipX.disabled = controlsDisabled;
    dom.btnFlipX.classList.toggle('is-active', fx);
    dom.btnFlipX.setAttribute('aria-pressed', fx ? 'true' : 'false');
  }
  if (dom.btnFlipY) {
    const fy = Boolean(activeTransform.flipY);
    dom.btnFlipY.disabled = controlsDisabled;
    dom.btnFlipY.classList.toggle('is-active', fy);
    dom.btnFlipY.setAttribute('aria-pressed', fy ? 'true' : 'false');
  }

  // Frame 5 editable badge text box
  if (dom.badgeTextBox) {
    dom.badgeTextBox.hidden = state.selectedFrameId !== 'frame-05';
  }

  // Reset & Share UI
  dom.btnResetPos.disabled = controlsDisabled;
  if (dom.btnEditorShare) dom.btnEditorShare.disabled = !allReady || state.busy;

  // Download CTA
  dom.btnDownloadLabel.textContent = state.busy ? 'Menyiapkan Twibbon...' : 'Download Twibbon HD';
  dom.btnDownloadHd.disabled = !allReady || state.busy;

  syncStepper();
}

function updateTransform(partial) {
  if (isCollageFrame()) {
    const slotState = state.collageSlots[state.activeSlotIndex];
    if (!slotState) return;
    slotState.transform = clampTransform({
      ...slotState.transform,
      ...partial,
    });
  } else {
    state.transform = clampTransform({
      ...state.transform,
      ...partial,
    });
  }
  // Changing photo position invalidates any previously exported blob
  revokeOutput();
  dom.exportError.hidden = true;
  scheduleCanvasRender();
  renderEditorVariants();
  syncEditorControls();
}

function renderEditorVariants() {
  if (!dom.editorFrameVariants) return;
  dom.editorFrameVariants.textContent = '';

  state.frames.forEach((frame) => {
    const isReady = frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === frame.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'variant-thumb';
    if (isSelected) btn.classList.add('is-selected');
    btn.disabled = !isReady || state.busy;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    btn.setAttribute('aria-label', frame.label);

    if (isReady) {
      const img = document.createElement('img');
      img.src = state.aspectRatio === '4x5' && frame.src4x5 ? frame.src4x5 : (frame.thumbSrc || frame.src);
      img.alt = frame.label;
      img.className = 'variant-thumb__img';
      img.decoding = 'async';
      btn.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.className = 'variant-thumb__empty';
      span.textContent = frame.label;
      btn.appendChild(span);
    }

    const name = document.createElement('span');
    name.className = 'variant-thumb__label';
    name.textContent = frame.label;
    btn.appendChild(name);

    if (isReady) {
      btn.addEventListener('click', () => {
        if (state.busy || state.selectedFrameId === frame.id) return;
        state.selectedFrameId = frame.id;
        syncFrameSelectionUI();
        onEnterEditStep();
      });
    }

    dom.editorFrameVariants.appendChild(btn);
  });
}

/* ==========================================================================
   PHOTO SOURCE PICKER & LIVE CAMERA CAPTURE
   ========================================================================== */

function openPhotoSourceDialog() {
  if (!dom.photoSourceDialog || state.busy) return;
  if (typeof dom.photoSourceDialog.showModal === 'function') {
    if (!dom.photoSourceDialog.open) dom.photoSourceDialog.showModal();
  } else {
    dom.photoSourceDialog.setAttribute('open', '');
  }
}

function closePhotoSourceDialog() {
  if (!dom.photoSourceDialog) return;
  if (typeof dom.photoSourceDialog.close === 'function') {
    if (dom.photoSourceDialog.open) dom.photoSourceDialog.close();
  } else {
    dom.photoSourceDialog.removeAttribute('open');
  }
}

function stopCameraStream() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  if (dom.cameraVideo) {
    dom.cameraVideo.srcObject = null;
  }
}

async function startCameraStream() {
  stopCameraStream();
  dom.cameraError.hidden = true;
  dom.cameraCaptureBtn.disabled = true;
  dom.cameraStatus.textContent = 'Menyiapkan kamera...';
  dom.cameraStatus.hidden = false;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: cameraFacingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    cameraStream = stream;
    dom.cameraVideo.srcObject = stream;
    dom.cameraVideo.classList.toggle('is-mirrored', cameraFacingMode === 'user');
    await dom.cameraVideo.play();
    dom.cameraStatus.hidden = true;
    dom.cameraCaptureBtn.disabled = false;
  } catch {
    dom.cameraStatus.hidden = true;
    dom.cameraError.textContent =
      'Kamera tidak dapat diakses dari browser. Silakan izinkan akses kamera atau unggah foto.';
    dom.cameraError.hidden = false;
  }
}

function openCameraDialog() {
  if (state.busy) return;
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    dom.cameraFallbackInput.click();
    return;
  }

  if (typeof dom.cameraDialog.showModal === 'function') {
    if (!dom.cameraDialog.open) dom.cameraDialog.showModal();
  } else {
    dom.cameraDialog.setAttribute('open', '');
  }
  startCameraStream();
}

function closeCameraDialog() {
  stopCameraStream();
  if (!dom.cameraDialog) return;
  if (typeof dom.cameraDialog.close === 'function') {
    if (dom.cameraDialog.open) dom.cameraDialog.close();
  } else {
    dom.cameraDialog.removeAttribute('open');
  }
}

async function captureFromCamera() {
  if (!cameraStream || !dom.cameraVideo || dom.cameraVideo.videoWidth === 0) return;

  const vw = dom.cameraVideo.videoWidth;
  const vh = dom.cameraVideo.videoHeight;
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = vw;
  snapCanvas.height = vh;
  const ctx = snapCanvas.getContext('2d');
  if (!ctx) return;

  if (cameraFacingMode === 'user') {
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(dom.cameraVideo, 0, 0, vw, vh);

  dom.cameraCaptureBtn.disabled = true;
  const blob = await new Promise((resolve) => snapCanvas.toBlob(resolve, 'image/jpeg', 0.94));
  snapCanvas.width = 0;
  snapCanvas.height = 0;

  closeCameraDialog();

  if (!blob) return;
  const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
  await processSelectedPhotoFile(file);
}

function resetPhotoTransform() {
  const dims = getActiveDims();
  const activeSlots = getActiveCollageSlots();
  if (isCollageFrame()) {
    const idx = state.activeSlotIndex;
    state.collageSlots[idx].transform = createDefaultSlotTransform(activeSlots[idx]);
  } else {
    state.transform = createDefaultTransform(dims.width, dims.height);
  }
  revokeOutput();
  dom.exportError.hidden = true;
  scheduleCanvasRender();
  renderEditorVariants();
  syncEditorControls();
}

function renderEditorVariants() {
  if (!dom.editorFrameVariants) return;
  dom.editorFrameVariants.textContent = '';

  state.frames.forEach((frame) => {
    const isReady = frame.status === 'ready';
    const isSelected = isReady && state.selectedFrameId === frame.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'variant-thumb';
    if (isSelected) btn.classList.add('is-selected');
    btn.disabled = !isReady || state.busy;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    btn.setAttribute('aria-label', frame.label);

    if (isReady) {
      const img = document.createElement('img');
      img.src = state.aspectRatio === '4x5' && frame.src4x5 ? frame.src4x5 : (frame.thumbSrc || frame.src);
      img.alt = frame.label;
      img.className = 'variant-thumb__img';
      img.decoding = 'async';
      btn.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.className = 'variant-thumb__empty';
      span.textContent = frame.label;
      btn.appendChild(span);
    }

    const name = document.createElement('span');
    name.className = 'variant-thumb__label';
    name.textContent = frame.label;
    btn.appendChild(name);

    if (isReady) {
      btn.addEventListener('click', () => {
        if (state.busy || state.selectedFrameId === frame.id) return;
        state.selectedFrameId = frame.id;
        syncFrameSelectionUI();
        onEnterEditStep();
      });
    }

    dom.editorFrameVariants.appendChild(btn);
  });
}

/* ==========================================================================
   PHOTO SOURCE PICKER & LIVE CAMERA CAPTURE
   ========================================================================== */

function openPhotoSourceDialog() {
  if (!dom.photoSourceDialog || state.busy) return;
  if (typeof dom.photoSourceDialog.showModal === 'function') {
    if (!dom.photoSourceDialog.open) dom.photoSourceDialog.showModal();
  } else {
    dom.photoSourceDialog.setAttribute('open', '');
  }
}

function closePhotoSourceDialog() {
  if (!dom.photoSourceDialog) return;
  if (typeof dom.photoSourceDialog.close === 'function') {
    if (dom.photoSourceDialog.open) dom.photoSourceDialog.close();
  } else {
    dom.photoSourceDialog.removeAttribute('open');
  }
}

function stopCameraStream() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  if (dom.cameraVideo) {
    dom.cameraVideo.srcObject = null;
  }
}

async function startCameraStream() {
  stopCameraStream();
  dom.cameraError.hidden = true;
  dom.cameraCaptureBtn.disabled = true;
  dom.cameraStatus.textContent = 'Menyiapkan kamera...';
  dom.cameraStatus.hidden = false;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: cameraFacingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    });
    cameraStream = stream;
    dom.cameraVideo.srcObject = stream;
    dom.cameraVideo.classList.toggle('is-mirrored', cameraFacingMode === 'user');
    await dom.cameraVideo.play();
    dom.cameraStatus.hidden = true;
    dom.cameraCaptureBtn.disabled = false;
  } catch {
    dom.cameraStatus.hidden = true;
    dom.cameraError.textContent =
      'Kamera tidak dapat diakses dari browser. Silakan izinkan akses kamera atau unggah foto.';
    dom.cameraError.hidden = false;
  }
}

function openCameraDialog() {
  if (state.busy) return;
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    dom.cameraFallbackInput.click();
    return;
  }

  if (typeof dom.cameraDialog.showModal === 'function') {
    if (!dom.cameraDialog.open) dom.cameraDialog.showModal();
  } else {
    dom.cameraDialog.setAttribute('open', '');
  }
  startCameraStream();
}

function closeCameraDialog() {
  stopCameraStream();
  if (!dom.cameraDialog) return;
  if (typeof dom.cameraDialog.close === 'function') {
    if (dom.cameraDialog.open) dom.cameraDialog.close();
  } else {
    dom.cameraDialog.removeAttribute('open');
  }
}

async function captureFromCamera() {
  if (!cameraStream || !dom.cameraVideo || dom.cameraVideo.videoWidth === 0) return;

  const vw = dom.cameraVideo.videoWidth;
  const vh = dom.cameraVideo.videoHeight;
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = vw;
  snapCanvas.height = vh;
  const ctx = snapCanvas.getContext('2d');
  if (!ctx) return;

  if (cameraFacingMode === 'user') {
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(dom.cameraVideo, 0, 0, vw, vh);

  dom.cameraCaptureBtn.disabled = true;
  const blob = await new Promise((resolve) => snapCanvas.toBlob(resolve, 'image/jpeg', 0.94));
  snapCanvas.width = 0;
  snapCanvas.height = 0;

  closeCameraDialog();

  if (!blob) return;
  const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
  await processSelectedPhotoFile(file);
}

async function processSelectedPhotoFile(file) {
  if (!file) return;

  dom.uploadError.hidden = true;
  dom.exportError.hidden = true;
  setBusy(true, 'Memproses foto...');

  try {
    const decoded = await loadUserPhoto(file);
    revokeOutput();
    if (isCollageFrame()) {
      const idx = state.activeSlotIndex;
      const prevPhoto = state.collageSlots[idx].photo;
      state.collageSlots[idx].photo = decoded;
      state.collageSlots[idx].transform = createDefaultSlotTransform(getActiveCollageSlots()[idx]);
      safeDisposePhoto(prevPhoto);
      const nextEmpty = state.collageSlots.findIndex((s) => !s.photo);
      if (nextEmpty !== -1) {
        state.activeSlotIndex = nextEmpty;
      }
    } else {
      const dims = getActiveDims();
      const prevPhoto = state.photo;
      state.photo = decoded;
      state.transform = createDefaultTransform(dims.width, dims.height);
      safeDisposePhoto(prevPhoto);
    }
    performCanvasRender();
    if (isEditorReadyForExport()) {
      setMobileEditorTab('adjust');
    }
  } catch (err) {
    const message =
      err instanceof PhotoValidationError
        ? err.message
        : 'Foto tidak dapat dibuka. Coba JPG, PNG, atau WebP.';
    dom.uploadError.textContent = message;
    dom.uploadError.hidden = false;
  } finally {
    setBusy(false);
  }
}

async function handlePhotoFileChange(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  // Clear input immediately so re-selecting the same filename triggers change again
  input.value = '';
  await processSelectedPhotoFile(file);
}

/* Pointer Events: Smooth Drag + 2-Finger Pinch Zoom + Frame 3 Slot Selection */
function handleStagePointerDown(event) {
  if (state.busy) return;
  if (event.button !== 0 && event.pointerType === 'mouse') return;

  if (isCollageFrame()) {
    const rect = dom.canvasStage.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const dims = getActiveDims();
      const activeSlots = getActiveCollageSlots();
      const cx = ((event.clientX - rect.left) / rect.width) * dims.width;
      const cy = ((event.clientY - rect.top) / rect.height) * dims.height;
      const hitIdx = activeSlots.findIndex(
        (s) => cx >= s.x && cx <= s.x + s.width && cy >= s.y && cy <= s.y + s.height,
      );
      if (hitIdx !== -1 && hitIdx !== state.activeSlotIndex) {
        state.activeSlotIndex = hitIdx;
        scheduleCanvasRender();
        syncEditorControls();
      }
      const targetIdx = hitIdx !== -1 ? hitIdx : state.activeSlotIndex;
      if (!state.collageSlots[targetIdx]?.photo) {
        event.preventDefault();
        openPhotoSourceDialog();
        return;
      }
    }
  }

  const activePhoto = getActivePhoto();
  const activeTransform = getActiveTransform();
  if (!activePhoto) return;

  event.preventDefault();
  dom.canvasStage.focus({ preventScroll: true });
  dom.canvasStage.setPointerCapture(event.pointerId);

  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (activePointers.size === 1) {
    dom.canvasStage.classList.add('is-dragging');
    dragAnchor = {
      clientX: event.clientX,
      clientY: event.clientY,
      startX: activeTransform.x,
      startY: activeTransform.y,
    };
    pinchAnchor = null;
  } else if (activePointers.size === 2) {
    const pts = Array.from(activePointers.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const midX = (pts[0].x + pts[1].x) / 2;
    const midY = (pts[0].y + pts[1].y) / 2;
    pinchAnchor = {
      dist: Math.max(dist, 10),
      midX,
      midY,
      startZoom: activeTransform.zoom,
      startX: activeTransform.x,
      startY: activeTransform.y,
    };
    dragAnchor = null;
  }
}

function handleStagePointerMove(event) {
  const activePhoto = getActivePhoto();
  if (!activePointers.has(event.pointerId) || !activePhoto || state.busy) return;
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  const rect = dom.canvasStage.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const dims = getActiveDims();
  const scaleX = dims.width / rect.width;
  const scaleY = dims.height / rect.height;

  if (activePointers.size === 2 && pinchAnchor) {
    const pts = Array.from(activePointers.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const midX = (pts[0].x + pts[1].x) / 2;
    const midY = (pts[0].y + pts[1].y) / 2;

    const nextZoom = pinchAnchor.startZoom * (dist / pinchAnchor.dist);
    const nextX = pinchAnchor.startX + (midX - pinchAnchor.midX) * scaleX;
    const nextY = pinchAnchor.startY + (midY - pinchAnchor.midY) * scaleY;
    updateTransform({ zoom: nextZoom, x: nextX, y: nextY });
    return;
  }

  if (activePointers.size === 1 && dragAnchor) {
    const dx = (event.clientX - dragAnchor.clientX) * scaleX;
    const dy = (event.clientY - dragAnchor.clientY) * scaleY;
    updateTransform({
      x: dragAnchor.startX + dx,
      y: dragAnchor.startY + dy,
    });
  }
}

function handleStagePointerEnd(event) {
  if (!activePointers.has(event.pointerId)) return;
  activePointers.delete(event.pointerId);

  if (dom.canvasStage.hasPointerCapture(event.pointerId)) {
    dom.canvasStage.releasePointerCapture(event.pointerId);
  }

  if (activePointers.size === 1) {
    const remaining = Array.from(activePointers.values())[0];
    const t = getActiveTransform();
    dragAnchor = {
      clientX: remaining.x,
      clientY: remaining.y,
      startX: t.x,
      startY: t.y,
    };
    pinchAnchor = null;
  } else if (activePointers.size === 0) {
    dragAnchor = null;
    pinchAnchor = null;
    dom.canvasStage.classList.remove('is-dragging');
  }
}

/* Keyboard Nudge & Zoom on Focused Stage */
function handleStageKeydown(event) {
  if (!getActivePhoto() || state.busy) return;
  const step = event.shiftKey ? 60 : 20;
  const t = getActiveTransform();

  switch (event.key) {
    case 'ArrowUp':
      event.preventDefault();
      updateTransform({ y: t.y - step });
      break;
    case 'ArrowDown':
      event.preventDefault();
      updateTransform({ y: t.y + step });
      break;
    case 'ArrowLeft':
      event.preventDefault();
      updateTransform({ x: t.x - step });
      break;
    case 'ArrowRight':
      event.preventDefault();
      updateTransform({ x: t.x + step });
      break;
    case '+':
    case '=':
      event.preventDefault();
      updateTransform({ zoom: t.zoom + 0.1 });
      break;
    case '-':
    case '_':
      event.preventDefault();
      updateTransform({ zoom: t.zoom - 0.1 });
      break;
    case '0':
      event.preventDefault();
      resetPhotoTransform();
      break;
    default:
      break;
  }
}

/* Trigger Browser Download for a PNG Blob URL (with iOS WKWebView Share-to-Save fallback) */
function isIOSDevice() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isIOSSafariBrowser() {
  const ua = navigator.userAgent;
  return isIOSDevice() && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV|Line/i.test(ua);
}

function triggerDownload(objectUrl, filename) {
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/* Export 1080 × 1920 PNG and Transition to Step 03 */
async function handleExportAndDownload() {
  const frame = getSelectedFrame();
  if (!frame || !isEditorReadyForExport() || state.busy) return;

  dom.exportError.hidden = true;
  setBusy(true, 'Menyiapkan Twibbon HD...');

  try {
    if (state.aspectRatio === '4x5' && !frame.image4x5) {
      await ensureFrame4x5Loaded(frame);
    } else if (state.aspectRatio === '9x16' && !frame.image) {
      await ensureFrameLoaded(frame);
    }
    const source = isCollageFrame() ? state.collageSlots : state.photo;
    const colorBox = getActiveColorBox();
    const badgeText = getActiveBadgeText();
    const dims = getActiveDims();
    const slotDefs = getActiveCollageSlots();
    const frameImg = getActiveFrameImage(frame);
    let blob;
    try {
      // Synchronous export keeps iOS user gesture alive for direct download
      blob = exportCompositionPngSync(source, frameImg, state.transform, colorBox, badgeText, dims, slotDefs);
    } catch {
      blob = await exportCompositionPng(source, frameImg, state.transform, colorBox, badgeText, dims, slotDefs);
    }
    revokeOutput();

    const safeFrameId = frame.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const ratioSuffix = state.aspectRatio === '4x5' ? '-4x5' : '';
    const filename = `HOF-2027-${safeFrameId || 'frame'}${ratioSuffix}.png`;
    const objectUrl = URL.createObjectURL(blob);

    state.outputBlob = blob;
    state.outputUrl = objectUrl;
    state.outputFilename = filename;

    // On iOS Chrome / In-App Browsers where <a download> on blob: is ignored by WKWebView,
    // invoke native Share Sheet ("Save Image") synchronously while gesture is active.
    if (isIOSDevice() && !isIOSSafariBrowser() && typeof navigator.share === 'function' && typeof File === 'function') {
      try {
        const file = new File([blob], filename, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: filename });
          setBusy(false);
          goToStep('share');
          return;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') {
          setBusy(false);
          goToStep('share');
          return;
        }
      }
    }

    // Standard download for Desktop, Android, and iOS Safari
    triggerDownload(objectUrl, filename);
    setBusy(false);
    goToStep('share');
  } catch (err) {
    setBusy(false);
    dom.exportError.textContent =
      err instanceof Error && err.message
        ? err.message
        : 'Twibbon belum berhasil disiapkan. Coba unduh kembali.';
    dom.exportError.hidden = false;
  }
}

/* ==========================================================================
   STEP 03 — SHARE YOUR MOMENT
   ========================================================================== */

function onEnterShareStep() {
  if (!state.outputUrl || !state.outputBlob) return;

  dom.sharePreviewImg.src = state.outputUrl;
  if (dom.copyFeedback) dom.copyFeedback.textContent = '';
  dom.shareFeedback.textContent = '';
  dom.btnCopyHandle?.classList.remove('is-copied');

  // FR-13: Show native Web Share button ONLY if browser supports sharing PNG files
  let canNativeShare = false;
  if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function') {
    try {
      const shareFile = new File([state.outputBlob], state.outputFilename || 'HOF-2027.png', {
        type: 'image/png',
      });
      canNativeShare = navigator.canShare({ files: [shareFile] });
    } catch {
      canNativeShare = false;
    }
  }
  dom.btnNativeShare.hidden = !canNativeShare;
}

async function handleCopyInstagramHandle() {
  if (dom.copyFeedback) dom.copyFeedback.textContent = '';

  // Primary: Modern Async Clipboard API
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(INSTAGRAM_HANDLE);
      dom.copyFeedback.textContent = `${INSTAGRAM_HANDLE} berhasil disalin!`;
      dom.btnCopyHandle?.classList.add('is-copied');
      window.setTimeout(() => {
        dom.btnCopyHandle?.classList.remove('is-copied');
      }, 2200);
      return;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  // Fallback: Select readonly handle input and copy
  try {
    dom.igHandleField.focus();
    dom.igHandleField.select();
    dom.igHandleField.setSelectionRange(0, INSTAGRAM_HANDLE.length);
    const copied = document.execCommand && document.execCommand('copy');
    if (copied) {
      dom.copyFeedback.textContent = `${INSTAGRAM_HANDLE} berhasil disalin!`;
      return;
    }
  } catch {
    // Fall through to manual instruction
  }

  dom.igHandleField.focus();
  dom.igHandleField.select();
  dom.copyFeedback.textContent = `Salin otomatis tidak didukung. Pilih dan salin teks ${INSTAGRAM_HANDLE} di atas secara manual.`;
}

async function handleEditorShare() {
  const frame = getSelectedFrame();
  if (!frame || !isEditorReadyForExport() || state.busy) return;

  dom.exportError.hidden = true;
  setBusy(true, 'Menyiapkan gambar...');

  try {
    if (!state.outputBlob) {
      if (state.aspectRatio === '4x5' && !frame.image4x5) {
        await ensureFrame4x5Loaded(frame);
      } else if (state.aspectRatio === '9x16' && !frame.image) {
        await ensureFrameLoaded(frame);
      }
      const dims = getActiveDims();
      const slotDefs = getActiveCollageSlots();
      const frameImg = getActiveFrameImage(frame);
      const blob = await exportCompositionPng(
        isCollageFrame() ? state.collageSlots : state.photo,
        frameImg,
        state.transform,
        getActiveColorBox(),
        getActiveBadgeText(),
        dims,
        slotDefs,
      );
      revokeOutput();
      const safeFrameId = frame.id.replace(/[^a-zA-Z0-9_-]/g, '');
      const ratioSuffix = state.aspectRatio === '4x5' ? '-4x5' : '';
      state.outputBlob = blob;
      state.outputUrl = URL.createObjectURL(blob);
      state.outputFilename = `HOF-2027-${safeFrameId}${ratioSuffix}.png`;
    }

    dom.sharePreviewImg.src = state.outputUrl;
    const file = new File([state.outputBlob], state.outputFilename || 'HOF-2027.png', {
      type: 'image/png',
    });

    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          title: 'Hall of Fame 2027 — Twibbon Studio',
          text: `I'M READY FOR HALL OF FAME 2027! ${INSTAGRAM_HANDLE}`,
          files: [file],
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        // Fall through to Step 03 + download
      }
    }

    triggerDownload(state.outputUrl, state.outputFilename);
    setBusy(false);
    goToStep('share');
    dom.shareFeedback.textContent =
      'PNG HD sudah diunduh. Unggah ke Instagram Story (@dgc.isfun) atau WhatsApp Story-mu!';
  } catch {
    dom.exportError.textContent = 'Gagal menyiapkan gambar untuk dibagikan. Coba lagi.';
    dom.exportError.hidden = false;
  } finally {
    setBusy(false);
  }
}

async function handleNativeShare() {
  if (!state.outputBlob) return;
  dom.shareFeedback.textContent = '';

  try {
    const file = new File([state.outputBlob], state.outputFilename || 'HOF-2027.png', {
      type: 'image/png',
    });
    await navigator.share({
      title: 'Hall of Fame 2027 — Twibbon Studio',
      text: `I'M READY FOR HALL OF FAME 2027! ${INSTAGRAM_HANDLE}`,
      files: [file],
    });
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    dom.shareFeedback.textContent =
      'Berbagi langsung tidak tersedia. Gunakan Download Ulang lalu unggah ke Instagram Story secara manual.';
  }
}

function handleRedownload() {
  if (!state.outputUrl || !state.outputFilename) return;
  triggerDownload(state.outputUrl, state.outputFilename);
  dom.shareFeedback.textContent =
    'Proses unduhan dimulai kembali. Jika tidak muncul otomatis, tekan lama gambar untuk menyimpan.';
}

function handleStartOver() {
  disposePhoto();
  revokeOutput();
  state.selectedFrameId = null;
  state.lastEditedFrameId = null;
  const dims = getActiveDims();
  state.transform = createDefaultTransform(dims.width, dims.height);
  state.badgeText = { line1: '', line2: '' };
  if (dom.inputBadge1) dom.inputBadge1.value = '';
  if (dom.inputBadge2) dom.inputBadge2.value = '';
  state.coverageOk = false;
  dom.uploadError.hidden = true;
  dom.exportError.hidden = true;
  dom.qualityHint.hidden = true;

  syncFrameSelectionUI();
  goToStep('select');
}

/* ==========================================================================
   EVENT BINDINGS & INITIALIZATION
   ========================================================================== */

function bindEvents() {
  // Global notice close
  dom.noticeClose.addEventListener('click', hideNotice);

  // Optional 9:16 / 4:5 ratio icon buttons in Step 02
  dom.btnRatio9x16?.addEventListener('click', () => {
    if (!state.busy) setAspectRatio('9x16');
  });
  dom.btnRatio4x5?.addEventListener('click', () => {
    if (!state.busy) setAspectRatio('4x5');
  });

  // Stepper back-navigation for completed steps
  dom.stepper.addEventListener('click', (event) => {
    const btn = event.target.closest('.stepper__btn');
    if (!btn || btn.disabled || state.busy) return;
    const target = btn.dataset.stepTarget;
    if (target === 'select' || target === 'edit') {
      goToStep(target);
    }
  });

  // Left Sidebar Navigation
  dom.sidebarNavItems.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled || state.busy) return;
      const target = btn.dataset.navStep;
      if (target) goToStep(target);
    });
  });

  // Header brand click -> return to Step 01 (home)
  const goHome = () => {
    if (!state.busy) goToStep('select');
  };
  dom.topbarHomeLink?.addEventListener('click', goHome);
  dom.topbarHomeLink?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      goHome();
    }
  });

  // Info / Panduan Modal
  const openInfoDialog = () => {
    if (!dom.infoDialog) return;
    if (typeof dom.infoDialog.showModal === 'function') {
      if (!dom.infoDialog.open) dom.infoDialog.showModal();
    } else {
      dom.infoDialog.setAttribute('open', '');
    }
  };
  const closeInfoDialog = () => {
    if (!dom.infoDialog) return;
    if (typeof dom.infoDialog.close === 'function') {
      if (dom.infoDialog.open) dom.infoDialog.close();
    } else {
      dom.infoDialog.removeAttribute('open');
    }
  };
  dom.btnHelpModal?.addEventListener('click', openInfoDialog);
  dom.btnSidebarInfo?.addEventListener('click', openInfoDialog);
  dom.infoCloseBtn?.addEventListener('click', closeInfoDialog);
  dom.infoDialog?.addEventListener('click', (event) => {
    if (event.target === dom.infoDialog) closeInfoDialog();
  });

  const openMobileMenu = () => {
    if (!dom.mobileMenuDialog) return;
    if (typeof dom.mobileMenuDialog.showModal === 'function') {
      if (!dom.mobileMenuDialog.open) dom.mobileMenuDialog.showModal();
    } else {
      dom.mobileMenuDialog.setAttribute('open', '');
    }
  };
  const closeMobileMenu = () => {
    if (!dom.mobileMenuDialog) return;
    if (typeof dom.mobileMenuDialog.close === 'function') {
      if (dom.mobileMenuDialog.open) dom.mobileMenuDialog.close();
    } else {
      dom.mobileMenuDialog.removeAttribute('open');
    }
  };
  dom.btnMobileMenu?.addEventListener('click', openMobileMenu);
  dom.mobileMenuClose?.addEventListener('click', closeMobileMenu);
  dom.mobileMenuDialog?.addEventListener('click', (event) => {
    if (event.target === dom.mobileMenuDialog) closeMobileMenu();
  });
  dom.mobileMenuGuide?.addEventListener('click', () => {
    closeMobileMenu();
    openInfoDialog();
  });

  // Step 01
  dom.btnContinue.addEventListener('click', () => {
    if (getSelectedFrame()) {
      goToStep('edit');
    }
  });

  // Preview Modal (FR-14)
  dom.dialogCloseBtn.addEventListener('click', closeFramePreviewDialog);
  dom.dialogSelectBtn.addEventListener('click', () => {
    const id = state.dialogFrameId;
    closeFramePreviewDialog();
    if (id) selectFrame(id, { autoAdvance: true });
  });
  dom.previewDialog.addEventListener('click', (event) => {
    if (event.target === dom.previewDialog) closeFramePreviewDialog();
  });

  // Step 02: Upload & Camera
  dom.btnStagePick.addEventListener('click', () => {
    if (!state.photo && !state.busy) openPhotoSourceDialog();
  });
  dom.btnUploadPhoto.addEventListener('click', () => {
    if (!state.busy) dom.photoInput.click();
  });
  dom.btnOpenCamera.addEventListener('click', () => {
    if (!state.busy) openCameraDialog();
  });
  dom.photoInput.addEventListener('change', handlePhotoFileChange);
  dom.cameraFallbackInput.addEventListener('change', handlePhotoFileChange);

  // Photo Source Picker Modal
  dom.sourceCloseBtn.addEventListener('click', closePhotoSourceDialog);
  dom.photoSourceDialog.addEventListener('click', (event) => {
    if (event.target === dom.photoSourceDialog) closePhotoSourceDialog();
  });
  dom.sourceUploadBtn.addEventListener('click', () => {
    closePhotoSourceDialog();
    if (!state.busy) dom.photoInput.click();
  });
  dom.sourceCameraBtn.addEventListener('click', () => {
    closePhotoSourceDialog();
    openCameraDialog();
  });

  // Live Camera Modal
  dom.cameraCloseBtn.addEventListener('click', closeCameraDialog);
  dom.cameraDialog.addEventListener('click', (event) => {
    if (event.target === dom.cameraDialog) closeCameraDialog();
  });
  dom.cameraDialog.addEventListener('cancel', () => stopCameraStream());
  dom.cameraSwitchBtn.addEventListener('click', () => {
    cameraFacingMode = cameraFacingMode === 'user' ? 'environment' : 'user';
    dom.cameraSwitchBtn.textContent =
      cameraFacingMode === 'user' ? 'Kamera Belakang' : 'Kamera Depan';
    startCameraStream();
  });
  dom.cameraCaptureBtn.addEventListener('click', captureFromCamera);

  // Step 02: Canvas Drag, Pinch, Wheel, Keyboard
  dom.canvasStage.addEventListener('pointerdown', handleStagePointerDown);
  dom.canvasStage.addEventListener('pointermove', handleStagePointerMove);
  dom.canvasStage.addEventListener('pointerup', handleStagePointerEnd);
  dom.canvasStage.addEventListener('pointercancel', handleStagePointerEnd);
  dom.canvasStage.addEventListener('keydown', handleStageKeydown);
  dom.canvasStage.addEventListener(
    'wheel',
    (event) => {
      if (!getActivePhoto() || state.busy) return;
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.06 : -0.06;
      updateTransform({ zoom: getActiveTransform().zoom + delta });
    },
    { passive: false },
  );

  // Step 02: Mobile editor segmented tabs
  dom.mobileEditorTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.editorTab) setMobileEditorTab(btn.dataset.editorTab);
    });
  });

  // Step 02: Collage slot selector pills (Frame 3)
  dom.collageSlotPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      if (state.busy || !isCollageFrame()) return;
      const idx = Number(pill.dataset.slotIndex);
      if (Number.isNaN(idx)) return;
      state.activeSlotIndex = idx;
      scheduleCanvasRender();
      syncEditorControls();
      if (!state.collageSlots[idx]?.photo) {
        openPhotoSourceDialog();
      }
    });
  });

  // Step 02: Zoom
  dom.zoomSlider.addEventListener('input', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ zoom: Number(dom.zoomSlider.value) / 100 });
  });
  dom.btnZoomOut.addEventListener('click', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ zoom: Math.round((getActiveTransform().zoom - 0.1) * 100) / 100 });
  });
  dom.btnZoomIn.addEventListener('click', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ zoom: Math.round((getActiveTransform().zoom + 0.1) * 100) / 100 });
  });

  // Step 02: Flip Horizontal & Vertical
  dom.btnFlipX?.addEventListener('click', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ flipX: !getActiveTransform().flipX });
  });
  dom.btnFlipY?.addEventListener('click', () => {
    if (!getActivePhoto() || state.busy) return;
    updateTransform({ flipY: !getActiveTransform().flipY });
  });

  // Step 02: Frame 5 editable badge text
  const handleBadgeInput = () => {
    state.badgeText.line1 = dom.inputBadge1?.value || '';
    state.badgeText.line2 = dom.inputBadge2?.value || '';
    revokeOutput();
    scheduleCanvasRender();
  };
  dom.inputBadge1?.addEventListener('input', handleBadgeInput);
  dom.inputBadge2?.addEventListener('input', handleBadgeInput);

  dom.btnResetPos.addEventListener('click', () => {
    if (getActivePhoto() && !state.busy) resetPhotoTransform();
  });
  dom.btnEditorShare?.addEventListener('click', handleEditorShare);

  // Step 02: Export
  dom.btnDownloadHd.addEventListener('click', handleExportAndDownload);

  // Step 03: Share actions
  dom.btnCopyHandle?.addEventListener('click', handleCopyInstagramHandle);
  dom.igHandleField?.addEventListener('click', () => dom.igHandleField?.select());
  dom.btnNativeShare.addEventListener('click', handleNativeShare);
  dom.btnRedownload.addEventListener('click', handleRedownload);
  dom.btnEditAgain.addEventListener('click', () => goToStep('edit'));
  dom.btnStartOver.addEventListener('click', handleStartOver);

  // Hash route Back/Forward browser history consistency
  window.addEventListener('hashchange', () => {
    const requested = getHashStep();
    if (requested !== state.step) {
      goToStep(requested, { syncHash: false });
    }
  });

  // Release memory & camera on unload
  window.addEventListener('beforeunload', () => {
    stopCameraStream();
    disposePhoto();
    revokeOutput();
  });
}

async function init() {
  bindEvents();
  renderLoadingPlaceholders();
  syncStepper();

  const initialRequested = getHashStep();
  state.frames = await loadAndValidateFrames();
  state.framesLoaded = true;
  renderFrameCards();

  if (initialRequested === 'edit' || initialRequested === 'share') {
    goToStep('select', {
      syncHash: true,
      replaceHash: true,
    });
  } else {
    goToStep('select', { syncHash: true, replaceHash: true });
  }

  // Preload full-resolution 9:16 frames quietly in background after initial paint
  const warmUpFrames = () => {
    state.frames.forEach((f) => {
      if (f.status === 'ready' && !f.image) ensureFrameLoaded(f);
    });
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(warmUpFrames, { timeout: 1500 });
  } else {
    window.setTimeout(warmUpFrames, 600);
  }
}

init();

})();
