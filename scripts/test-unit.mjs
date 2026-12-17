#!/usr/bin/env node
/**
 * Zero-dependency Unit & Static Integrity Regression Tests
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  CANVAS_HEIGHT_4X5,
  FRAME_3_SLOTS,
  FRAME_3_SLOTS_4X5,
  createDefaultTransform,
  createDefaultSlotTransform,
  clamp,
  clampTransform,
  normalizeRotationDeg,
  getPhotoScale,
  getSlotPhotoScale,
  checkPhotoCoverage,
} from '../src/canvas-engine.js';

const ROOT = process.cwd();

console.log('\n[Unit Tests] Canvas Engine & Asset Integrity');

// 1. Canvas dimensions & clamping
assert.equal(CANVAS_WIDTH, 1080);
assert.equal(CANVAS_HEIGHT, 1920);
assert.equal(CANVAS_HEIGHT_4X5, 1350);
assert.equal(clamp(NaN, 0, 10), 0);
assert.equal(clamp(50, 0, 10), 10);
assert.equal(clamp(-5, 0, 10), 0);

const clamped = clampTransform({ x: 99999, y: -99999, zoom: 10, rotationDeg: -500 });
assert.equal(clamped.x, CANVAS_WIDTH * 2);
assert.equal(clamped.y, -CANVAS_HEIGHT);
assert.equal(clamped.zoom, 3.0);
assert.equal(clamped.rotationDeg, -180);

assert.equal(normalizeRotationDeg(270), -90);
assert.equal(normalizeRotationDeg(-270), 90);
assert.equal(normalizeRotationDeg(180), 180);

// 2. Scaling & default transforms
const photo = { source: {}, width: 1200, height: 1600 };
assert.ok(getPhotoScale(photo, 1) >= Math.max(1080 / 1200, 1920 / 1600));
const defT = createDefaultTransform();
assert.deepEqual(defT, { x: 540, y: 960, zoom: 1, rotationDeg: 0, flipX: false, flipY: false });
assert.equal(checkPhotoCoverage(photo, null, defT).covered, true);
assert.equal(checkPhotoCoverage(photo, null, { ...defT, zoom: 0.5 }).covered, false);

// 3. Frame 3 4-slot collage bounds
assert.equal(FRAME_3_SLOTS.length, 4);
for (const slot of FRAME_3_SLOTS) {
  assert.ok(slot.x >= 0 && slot.y >= 0);
  assert.ok(slot.x + slot.width <= CANVAS_WIDTH);
  assert.ok(slot.y + slot.height <= CANVAS_HEIGHT);
  const st = createDefaultSlotTransform(slot);
  assert.equal(st.x, slot.x + slot.width / 2);
  assert.equal(st.y, slot.y + slot.height / 2);
  assert.ok(getSlotPhotoScale(photo, slot, 1) >= Math.max(slot.width / photo.width, slot.height / photo.height));
}

// 4. Static HTML, config, and asset references
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
assert.ok(html.includes('<title>Twibbon | DANASTRA HOF2027</title>'), 'Title should be Twibbon | DANASTRA HOF2027');
assert.ok(fs.existsSync(path.join(ROOT, 'assets/branding/favicon-hof-white.png')), 'White HOF favicon exists');
assert.ok(fs.existsSync(path.join(ROOT, 'assets/decorations/17_scenic_kiri_bawah.png')), 'Sidebar scenic asset exists');
assert.ok(fs.existsSync(path.join(ROOT, 'src/bundle.js')), 'Built classic bundle exists');

const framesCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/frames.json'), 'utf8'));
assert.equal(framesCfg.length, 5);
for (const f of framesCfg) {
  const rel = f.src.replace(/^\.\//, '');
  assert.ok(fs.existsSync(path.join(ROOT, rel)), `Frame asset exists: ${rel}`);
  if (f.src4x5) {
    const rel4 = f.src4x5.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(ROOT, rel4)), `Frame 4:5 asset exists: ${rel4}`);
  }
}

assert.equal(FRAME_3_SLOTS_4X5.length, 4);
for (const slot of FRAME_3_SLOTS_4X5) {
  assert.ok(slot.x >= 0 && slot.y >= 0);
  assert.ok(slot.x + slot.width <= CANVAS_WIDTH);
  assert.ok(slot.y + slot.height <= CANVAS_HEIGHT_4X5);
}

console.log('PASS: All unit & static integrity assertions passed!\n');
