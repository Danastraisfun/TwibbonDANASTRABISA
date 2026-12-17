#!/usr/bin/env node
/**
 * Frame Asset Validator for Pra Hall of Fame 2026 — Twibbon Studio
 * Zero external dependencies. Validates every entry in config/frames.json:
 * - File exists & is a valid PNG
 * - Dimensions are exactly 1080 × 1920 px (9:16 portrait)
 * - PNG has alpha channel (color type 6 RGBA or 4 Grayscale+Alpha, or tRNS)
 * - Actually contains genuine transparent pixels (alpha < 200)
 * - Warns if file size exceeds 3 MB performance target
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const CONFIG_PATH = path.join(ROOT, 'config', 'frames.json');
const EXPECTED_W = 1080;
const EXPECTED_H = 1920;
const EXPECTED_H_4X5 = 1350;
const WARN_BYTES = 3 * 1024 * 1024;
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function inspectPng(buffer) {
  if (buffer.length < 33 || !buffer.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error('Bukan file PNG yang valid (signature tidak cocok).');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let hasTrns = false;
  const idatChunks = [];

  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buffer.length) break;

    if (type === 'IHDR') {
      width = buffer.readUInt32BE(dataStart);
      height = buffer.readUInt32BE(dataStart + 4);
      bitDepth = buffer[dataStart + 8];
      colorType = buffer[dataStart + 9];
      interlace = buffer[dataStart + 12];
    } else if (type === 'tRNS') {
      hasTrns = true;
    } else if (type === 'IDAT') {
      idatChunks.push(buffer.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4;
  }

  const hasAlphaChannel = colorType === 6 || colorType === 4 || hasTrns;
  let transparentRatio = null;

  // For standard 8-bit non-interlaced RGBA (colorType 6), verify actual transparent pixels
  if (colorType === 6 && bitDepth === 8 && interlace === 0 && idatChunks.length > 0) {
    const raw = zlib.inflateSync(Buffer.concat(idatChunks));
    const bpp = 4;
    const stride = width * bpp;
    const prevRow = Buffer.alloc(stride);
    const curRow = Buffer.alloc(stride);

    let transparentCount = 0;
    let pos = 0;

    for (let y = 0; y < height; y += 1) {
      const filterType = raw[pos++];
      for (let i = 0; i < stride; i += 1) {
        const x = raw[pos++];
        const a = i >= bpp ? curRow[i - bpp] : 0;
        const b = prevRow[i];
        const c = i >= bpp ? prevRow[i - bpp] : 0;

        let val;
        if (filterType === 0) val = x;
        else if (filterType === 1) val = (x + a) & 0xff;
        else if (filterType === 2) val = (x + b) & 0xff;
        else if (filterType === 3) val = (x + ((a + b) >> 1)) & 0xff;
        else if (filterType === 4) val = (x + paethPredictor(a, b, c)) & 0xff;
        else throw new Error(`Filter PNG tidak dikenal: ${filterType}`);

        curRow[i] = val;
        if ((i & 3) === 3 && val < 200) {
          transparentCount += 1;
        }
      }
      curRow.copy(prevRow);
    }

    transparentRatio = transparentCount / (width * height);
  }

  return { width, height, bitDepth, colorType, hasAlphaChannel, transparentRatio };
}

function main() {
  if (!fs.existsSync(CONFIG_PATH)) {
    console.error('ERROR: config/frames.json tidak ditemukan.');
    process.exit(1);
  }

  const frames = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  let allPassed = true;

  console.log('\nValidasi Template Frame — KICK OFF DANASTRA BISA 2027\n' + '='.repeat(56));

  for (const frame of frames) {
    const cleanRel = String(frame.src || '').split('?')[0].replace(/^\.\//, '');
    const absPath = path.join(ROOT, cleanRel);

    if (!fs.existsSync(absPath)) {
      console.log(`❌ [${frame.id}] ${frame.label}: File belum tersedia (${cleanRel})`);
      allPassed = false;
      continue;
    }

    try {
      const stat = fs.statSync(absPath);
      const buf = fs.readFileSync(absPath);
      const info = inspectPng(buf);
      const issues = [];
      const warnings = [];

      if (info.width !== EXPECTED_W || info.height !== EXPECTED_H) {
        issues.push(`Resolusi ${info.width}×${info.height} (harus ${EXPECTED_W}×${EXPECTED_H})`);
      }
      if (!info.hasAlphaChannel) {
        issues.push(`Tidak memiliki channel alpha (colorType=${info.colorType})`);
      } else if (info.transparentRatio !== null && info.transparentRatio < 0.03) {
        issues.push(`Area transparan terlalu kecil (${(info.transparentRatio * 100).toFixed(2)}%, minimal 3%)`);
      }
      if (stat.size > WARN_BYTES) {
        warnings.push(`Ukuran ${(stat.size / 1024 / 1024).toFixed(2)} MB (saran ≤ 3 MB)`);
      }

      if (issues.length > 0) {
        console.log(`❌ [${frame.id}] ${frame.label}: ${issues.join('; ')}`);
        allPassed = false;
      } else {
        const pct =
          info.transparentRatio !== null ? `${(info.transparentRatio * 100).toFixed(1)}% alpha` : 'alpha OK';
        const sizeKb = `${Math.round(stat.size / 1024)} KB`;
        const warnText = warnings.length > 0 ? ` ⚠ ${warnings.join('; ')}` : '';
        console.log(`✅ [${frame.id}] ${frame.label}: ${info.width}×${info.height}, ${pct}, ${sizeKb}${warnText}`);
      }

      if (frame.src4x5) {
        const cleanRel4x5 = String(frame.src4x5).split('?')[0].replace(/^\.\//, '');
        const absPath4x5 = path.join(ROOT, cleanRel4x5);
        if (!fs.existsSync(absPath4x5)) {
          console.log(`❌ [${frame.id}] ${frame.label} (4:5): File belum tersedia (${cleanRel4x5})`);
          allPassed = false;
        } else {
          const stat4 = fs.statSync(absPath4x5);
          const buf4 = fs.readFileSync(absPath4x5);
          const info4 = inspectPng(buf4);
          if (info4.width !== EXPECTED_W || info4.height !== EXPECTED_H_4X5) {
            console.log(`❌ [${frame.id}] ${frame.label} (4:5): Resolusi ${info4.width}×${info4.height} (harus ${EXPECTED_W}×${EXPECTED_H_4X5})`);
            allPassed = false;
          } else if (!info4.hasAlphaChannel || (info4.transparentRatio !== null && info4.transparentRatio < 0.03)) {
            console.log(`❌ [${frame.id}] ${frame.label} (4:5): Alpha tidak valid`);
            allPassed = false;
          } else {
            const pct4 = info4.transparentRatio !== null ? `${(info4.transparentRatio * 100).toFixed(1)}% alpha` : 'alpha OK';
            console.log(`✅ [${frame.id}] ${frame.label} (4:5): ${info4.width}×${info4.height}, ${pct4}, ${Math.round(stat4.size / 1024)} KB`);
          }
        }
      }
    } catch (err) {
      console.log(`❌ [${frame.id}] ${frame.label}: ${err.message}`);
      allPassed = false;
    }
  }

  console.log('');
  process.exit(allPassed ? 0 : 1);
}

main();
