#!/usr/bin/env node
/**
 * Zero-dependency classic-script bundler so index.html works identically
 * on HTTP/HTTPS hosting AND when double-clicked locally via file://.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const FILES = [
  'src/canvas-engine.js',
  'src/frames.js',
  'src/photo.js',
  'src/app.js',
];

function stripModuleSyntax(code, relPath) {
  // Remove multi-line or single-line import statements
  let cleaned = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '');
  // Convert `export async function` / `export function` / `export const` / `export let`
  cleaned = cleaned.replace(/^export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, '');
  return `\n/* ==================== ${relPath} ==================== */\n${cleaned.trim()}\n`;
}

const parts = [
  '/*! Pra Hall of Fame 2026 — Twibbon Studio (Classic Bundle for HTTP & file://) */',
  '(function () {',
  "  'use strict';",
];

// Embed base64 frame fallbacks ONLY for local file:// protocol so canvas.toBlob() never taints
const frameMap = {};
const frameMap4x5 = {};
const cfgPath = path.join(ROOT, 'config', 'frames.json');
const cfgFrames = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : [];
for (const entry of cfgFrames) {
  const rel = String(entry?.src || '').split('?')[0].replace(/^\.\//, '');
  const framePath = path.join(ROOT, rel);
  if (entry?.id && rel && fs.existsSync(framePath)) {
    const b64 = fs.readFileSync(framePath).toString('base64');
    frameMap[entry.id] = `data:image/png;base64,${b64}`;
  }
  const rel4x5 = String(entry?.src4x5 || '').split('?')[0].replace(/^\.\//, '');
  const framePath4x5 = path.join(ROOT, rel4x5);
  if (entry?.id && rel4x5 && fs.existsSync(framePath4x5)) {
    const b64_4x5 = fs.readFileSync(framePath4x5).toString('base64');
    frameMap4x5[entry.id] = `data:image/png;base64,${b64_4x5}`;
  }
}

for (const rel of FILES) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  parts.push(stripModuleSyntax(src, rel));
}

parts.push('})();\n');

const outPath = path.join(ROOT, 'src/bundle.js');
fs.writeFileSync(outPath, parts.join('\n'), 'utf8');
console.log(`Built ${outPath} (${Math.round(fs.statSync(outPath).size / 1024)} KB)`);

const out9x16Path = path.join(ROOT, 'src/bundle-9x16.js');
const bundle9x16 = `/*! Lazy 9:16 frame fallbacks for local file:// protocol */\nwindow.FILE_PROTOCOL_FRAMES = ${JSON.stringify(frameMap)};\n`;
fs.writeFileSync(out9x16Path, bundle9x16, 'utf8');
console.log(`Built ${out9x16Path} (${Math.round(fs.statSync(out9x16Path).size / 1024)} KB)`);

const out4x5Path = path.join(ROOT, 'src/bundle-4x5.js');
const bundle4x5 = `/*! Lazy 4:5 frame fallbacks for local file:// protocol */\nwindow.FILE_PROTOCOL_FRAMES_4X5 = ${JSON.stringify(frameMap4x5)};\n`;
fs.writeFileSync(out4x5Path, bundle4x5, 'utf8');
console.log(`Built ${out4x5Path} (${Math.round(fs.statSync(out4x5Path).size / 1024)} KB)`);
