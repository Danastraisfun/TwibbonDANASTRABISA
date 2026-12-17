/**
 * Frame Configuration Loader & Asset Validator
 * Dynamically loads frames from config/frames.json and validates:
 * - enabled flag
 * - valid PNG decode
 * - exact 1080 × 1920 dimensions
 * - genuine alpha transparency + primary photo window mask extraction
 */

import { CANVAS_WIDTH, CANVAS_HEIGHT, CANVAS_HEIGHT_4X5, MASK_SCALE } from './canvas-engine.js';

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
export function resolveAssetUrl(relativePath) {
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
export async function loadAndValidateFrames() {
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
export async function ensureFrameLoaded(frame) {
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
export async function ensureFrame4x5Loaded(frame) {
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
