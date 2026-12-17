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
  FRAME_1_TEXT_BOX,
  createDefaultTransform,
  clamp,
  clampTransform,
  normalizeRotationDeg,
  getPhotoScale,
  checkPhotoCoverage,
} from '../src/canvas-engine.js';

const ROOT = process.cwd();

console.log('\n[Unit Tests] Canvas Engine & Asset Integrity');

// 1. Canvas dimensions & clamping
assert.equal(CANVAS_WIDTH, 1080);
assert.equal(CANVAS_HEIGHT, 1920);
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

// 3. Static HTML, config, and asset references
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
assert.ok(
  html.includes('<title>Twibbon | KICK OFF DANASTRA BISA 2027</title>'),
  'Title should be Twibbon | KICK OFF DANASTRA BISA 2027',
);
assert.ok(fs.existsSync(path.join(ROOT, 'assets/branding/favicon-danastra-bisa.png')), 'DANASTRA BISA favicon exists');
assert.ok(fs.existsSync(path.join(ROOT, 'assets/branding/logo-danastra-bisa-2027.png')), 'DANASTRA BISA logo exists');
assert.ok(fs.existsSync(path.join(ROOT, 'assets/fonts/MeproExorenTrialRegular.ttf')), 'MeproExoren font exists');
assert.ok(FRAME_1_TEXT_BOX.x > 0 && FRAME_1_TEXT_BOX.y > 1400 && FRAME_1_TEXT_BOX.maxWidth > 300, 'Frame 1 text box bounds valid');
assert.ok(fs.existsSync(path.join(ROOT, 'src/bundle.js')), 'Built classic bundle exists');
assert.ok(fs.existsSync(path.join(ROOT, 'src/bundle-9x16.js')), 'Built 9:16 bundle exists');

const framesCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/frames.json'), 'utf8'));
assert.equal(framesCfg.length, 4);
for (const f of framesCfg) {
  const rel = f.src.replace(/^\.\//, '');
  assert.ok(fs.existsSync(path.join(ROOT, rel)), `Frame asset exists: ${rel}`);
  if (f.thumb) {
    const relThumb = f.thumb.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(ROOT, relThumb)), `Frame thumb exists: ${relThumb}`);
  }
}

console.log('PASS: All unit & static integrity assertions passed!\n');
