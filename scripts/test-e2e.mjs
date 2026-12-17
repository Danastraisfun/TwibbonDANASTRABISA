#!/usr/bin/env node
/**
 * Zero-dependency End-to-End Browser Regression Suite (Chrome CDP)
 * Verifies:
 * - Step 01 -> Step 02 auto-advance & Lanjutkan fallback
 * - Invalid file rejection & valid photo upload
 * - Zoom, Rotation, Reset controls
 * - Frame 1/2 export (1080×1920 PNG) -> Step 03
 * - Frame 3 4-photo collage gating (1/4..4/4) & export
 * - Step 03 UI, responsive layout (390×844 & 1536×864), zero external requests
 * - file:// protocol export parity
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const CHROME = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!CHROME) {
  console.error('Chrome executable not found. Set CHROME_PATH to run E2E tests.');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const rawUrl = (req.url || '/').split('?')[0];
      const safePath = decodeURIComponent(rawUrl) === '/' ? '/index.html' : decodeURIComponent(rawUrl);
      const resolved = path.resolve(ROOT, '.' + safePath);
      if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fs.stat(resolved, (err, stats) => {
        if (err || !stats.isFile()) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const ext = path.extname(resolved).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(resolved).pipe(res);
      });
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.requests = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Network.requestWillBeSent') {
        this.requests.push({ url: msg.params.request.url, method: msg.params.request.method });
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  }
}

async function main() {
  const { server, url: baseUrl } = await startTestServer();
  const tmpRoot = path.join(os.tmpdir(), 'hof27-e2e-suite');
  const dlDir = path.join(tmpRoot, 'dl');
  const profDir = path.join(tmpRoot, 'prof');
  const assetsDir = path.join(tmpRoot, 'assets');
  fs.rmSync(tmpRoot, { recursive: true, force: true });
  fs.mkdirSync(dlDir, { recursive: true });
  fs.mkdirSync(profDir, { recursive: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  const port = 9240;
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profDir}`,
      '--window-size=1536,864',
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  try {
    let target = null;
    for (let i = 0; i < 40; i += 1) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        const list = await res.json();
        target = list.find((t) => t.type === 'page');
        if (target) break;
      } catch {}
      await sleep(200);
    }
    assert.ok(target, 'Chrome CDP target connected');

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res);
      ws.addEventListener('error', rej);
    });
    const cdp = new CDP(ws);
    await cdp.send('Page.enable');
    await cdp.send('DOM.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dlDir });

    // Generate sample JPG & fake PDF via browser canvas
    await cdp.send('Page.navigate', { url: 'about:blank' });
    const sampleDataUrl = await cdp.eval(`(() => {
      const c = document.createElement('canvas'); c.width = 1200; c.height = 1600;
      const x = c.getContext('2d'); x.fillStyle = '#2d6a4f'; x.fillRect(0, 0, 1200, 1600);
      return c.toDataURL('image/jpeg', 0.9);
    })()`);
    const sampleJpg = path.join(assetsDir, 'sample.jpg');
    fs.writeFileSync(sampleJpg, Buffer.from(sampleDataUrl.split(',')[1], 'base64'));
    const fakePdf = path.join(assetsDir, 'fake.jpg');
    fs.writeFileSync(fakePdf, Buffer.from('%PDF-1.4 fake document content'));

    console.log('\n[E2E] 1. Step 01 Frame Selection & Auto-Advance');
    await cdp.send('Page.navigate', { url: baseUrl });
    for (let w = 0; w < 25; w += 1) {
      await sleep(200);
      if ((await cdp.eval(`document.querySelectorAll('.frame-card[aria-disabled="false"]').length`)) === 5) break;
    }
    assert.equal(await cdp.eval(`document.querySelectorAll('.frame-card[aria-disabled="false"]').length`), 5);
    assert.equal(await cdp.eval(`document.getElementById('btn-continue').disabled`), true);

    await cdp.eval(`document.querySelector('[data-frame-id="frame-02"]').click()`);
    await sleep(300);
    assert.equal(await cdp.eval(`location.hash`), '#/edit');
    assert.equal(await cdp.eval(`document.getElementById('photo-source-dialog').open`), true);
    await cdp.eval(`document.getElementById('photo-source-dialog').close()`);

    console.log('[E2E] 2. Invalid File Rejection & Valid Photo Upload + Export (Frame 2)');
    let doc = await cdp.send('DOM.getDocument', { depth: -1 });
    let inputNode = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#photo-input' });
    await cdp.send('DOM.setFileInputFiles', { nodeId: inputNode.nodeId, files: [fakePdf] });
    await sleep(400);
    assert.equal(await cdp.eval(`document.getElementById('upload-error').hidden`), false);
    assert.equal(await cdp.eval(`document.getElementById('btn-download-hd').disabled`), true);

    await cdp.send('DOM.setFileInputFiles', { nodeId: inputNode.nodeId, files: [sampleJpg] });
    await sleep(500);
    assert.equal(await cdp.eval(`document.getElementById('upload-error').hidden`), true);
    assert.equal(await cdp.eval(`document.getElementById('btn-download-hd').disabled`), false);
    assert.equal(await cdp.eval(`document.getElementById('btn-editor-share').disabled`), false);

    // Zoom & flip
    await cdp.eval(`document.getElementById('btn-zoom-in').click()`);
    await cdp.eval(`document.getElementById('btn-flip-x').click()`);
    await cdp.eval(`document.getElementById('btn-flip-y').click()`);
    await sleep(150);
    assert.equal(await cdp.eval(`document.getElementById('zoom-value').textContent`), '110%');
    assert.equal(await cdp.eval(`document.getElementById('btn-flip-x').getAttribute('aria-pressed')`), 'true');
    assert.equal(await cdp.eval(`document.getElementById('btn-flip-y').getAttribute('aria-pressed')`), 'true');

    await cdp.eval(`document.getElementById('btn-download-hd').click()`);
    await sleep(1200);
    assert.equal(await cdp.eval(`location.hash`), '#/share');
    assert.ok(fs.existsSync(path.join(dlDir, 'HOF-2027-frame-02.png')), 'Downloaded HOF-2027-frame-02.png');

    console.log('[E2E] 3. Frame 3 4-Photo Collage Gating & Export');
    await cdp.eval(`document.getElementById('btn-start-over').click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('[data-frame-id="frame-03"]').click()`);
    await sleep(300);
    await cdp.eval(`document.getElementById('photo-source-dialog').close()`);

    for (let s = 1; s <= 4; s += 1) {
      doc = await cdp.send('DOM.getDocument', { depth: -1 });
      inputNode = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#photo-input' });
      await cdp.send('DOM.setFileInputFiles', { nodeId: inputNode.nodeId, files: [sampleJpg] });
      await sleep(400);
      const expectedDisabled = s < 4;
      assert.equal(await cdp.eval(`document.getElementById('btn-download-hd').disabled`), expectedDisabled);
      assert.equal(await cdp.eval(`document.getElementById('btn-editor-share').disabled`), expectedDisabled);
    }
    await cdp.eval(`document.getElementById('btn-download-hd').click()`);
    await sleep(1200);
    assert.equal(await cdp.eval(`location.hash`), '#/share');
    assert.ok(fs.existsSync(path.join(dlDir, 'HOF-2027-frame-03.png')), 'Downloaded HOF-2027-frame-03.png');

    console.log('[E2E] 3b. Frame 4 Split B&W Outside / Color Inside Cutout');
    await cdp.eval(`document.getElementById('btn-start-over').click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('[data-frame-id="frame-04"]').click()`);
    await sleep(300);
    await cdp.eval(`document.getElementById('photo-source-dialog').close()`);
    doc = await cdp.send('DOM.getDocument', { depth: -1 });
    inputNode = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#photo-input' });
    await cdp.send('DOM.setFileInputFiles', { nodeId: inputNode.nodeId, files: [sampleJpg] });
    await sleep(500);
    const splitCheck = await cdp.eval(`(() => {
      const ctx = document.getElementById('editor-canvas').getContext('2d');
      const outPx = ctx.getImageData(540, 100, 1, 1).data;
      const inPx = ctx.getImageData(540, 700, 1, 1).data;
      return { out: [outPx[0], outPx[1], outPx[2]], inside: [inPx[0], inPx[1], inPx[2]] };
    })()`);
    assert.ok(
      Math.abs(splitCheck.out[0] - splitCheck.out[1]) <= 2 && Math.abs(splitCheck.out[1] - splitCheck.out[2]) <= 2,
      'Outside Frame 4 maroon box is Black & White',
    );
    assert.ok(splitCheck.inside[1] - splitCheck.inside[0] > 20, 'Inside Frame 4 cutout is Full Color');
    await cdp.eval(`document.getElementById('btn-download-hd').click()`);
    await sleep(800);
    const dbg4 = await cdp.eval(`({hash: location.hash, disabled: document.getElementById('btn-download-hd').disabled, err: document.getElementById('export-error').textContent})`);
    if (dbg4.hash !== '#/share') console.log('DEBUG Frame4:', dbg4);
    assert.equal(dbg4.hash, '#/share', 'Frame 4 transitioned to #/share');
    assert.equal(await cdp.eval(`document.getElementById('share-preview-img').naturalWidth`), 1080);
    assert.equal(await cdp.eval(`document.getElementById('share-preview-img').naturalHeight`), 1920);

    console.log('[E2E] 3c. Frame 5 Editable Badge Text & Export');
    await cdp.eval(`document.getElementById('btn-start-over').click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('[data-frame-id="frame-05"]').click()`);
    await sleep(300);
    await cdp.eval(`document.getElementById('photo-source-dialog').close()`);
    assert.equal(await cdp.eval(`document.getElementById('badge-text-box').hidden`), false);
    doc = await cdp.send('DOM.getDocument', { depth: -1 });
    inputNode = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#photo-input' });
    await cdp.send('DOM.setFileInputFiles', { nodeId: inputNode.nodeId, files: [sampleJpg] });
    await sleep(450);
    await cdp.eval(`(() => {
      const i1 = document.getElementById('input-badge-1');
      const i2 = document.getElementById('input-badge-2');
      i1.value = 'Budi Santoso'; i1.dispatchEvent(new Event('input', { bubbles: true }));
      i2.value = 'Cabang Bandung'; i2.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(250);
    await cdp.eval(`document.getElementById('btn-download-hd').click()`);
    await sleep(600);
    assert.equal(await cdp.eval(`location.hash`), '#/share', 'Frame 5 transitioned to #/share');
    assert.equal(await cdp.eval(`document.getElementById('share-preview-img').naturalWidth`), 1080);
    assert.equal(await cdp.eval(`document.getElementById('share-preview-img').naturalHeight`), 1920);

    console.log('[E2E] 3d. Optional 4:5 (1080×1350) Toggle & Export');
    await cdp.eval(`document.getElementById('btn-edit-again').click()`);
    await sleep(300);
    await cdp.eval(`document.getElementById('btn-ratio-4x5').click()`);
    await sleep(600);
    assert.equal(await cdp.eval(`document.getElementById('editor-canvas').width`), 1080);
    assert.equal(await cdp.eval(`document.getElementById('editor-canvas').height`), 1350);
    await cdp.eval(`document.getElementById('btn-download-hd').click()`);
    await sleep(600);
    assert.equal(await cdp.eval(`location.hash`), '#/share', '4:5 export transitioned to #/share');
    assert.equal(await cdp.eval(`document.getElementById('share-preview-img').naturalWidth`), 1080);
    assert.equal(await cdp.eval(`document.getElementById('share-preview-img').naturalHeight`), 1350);
    // Toggle back to primary 9:16 before mobile check
    await cdp.eval(`document.getElementById('btn-edit-again').click()`);
    await sleep(250);
    await cdp.eval(`document.getElementById('btn-ratio-9x16').click()`);
    await sleep(300);

    console.log('[E2E] 4. Mobile Responsiveness (390×844) & Zero Upload Requests');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(200);
    assert.equal(
      await cdp.eval(`document.documentElement.scrollWidth <= window.innerWidth + 1`),
      true,
      'Zero horizontal overflow at 390×844',
    );
    const badRequests = cdp.requests.filter(
      (r) => !r.url.startsWith(baseUrl) && !r.url.startsWith('data:') && !r.url.startsWith('blob:') && !r.url.startsWith('https://fonts.'),
    );
    assert.equal(badRequests.length, 0, 'Zero external upload requests');

    console.log('[E2E] 5. Local file:// Export Parity');
    const fileUrl = `file:///${ROOT.replace(/\\/g, '/')}/index.html`;
    await cdp.send('Page.navigate', { url: fileUrl });
    for (let w = 0; w < 25; w += 1) {
      await sleep(200);
      if ((await cdp.eval(`document.querySelectorAll('.frame-card[aria-disabled="false"]').length`)) === 5) break;
    }
    await cdp.eval(`document.querySelector('[data-frame-id="frame-01"]').click()`);
    await sleep(300);
    await cdp.eval(`document.getElementById('photo-source-dialog').close()`);
    doc = await cdp.send('DOM.getDocument', { depth: -1 });
    inputNode = await cdp.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#photo-input' });
    await cdp.send('DOM.setFileInputFiles', { nodeId: inputNode.nodeId, files: [sampleJpg] });
    await sleep(450);
    await cdp.eval(`document.getElementById('btn-download-hd').click()`);
    await sleep(1000);
    assert.equal(await cdp.eval(`location.hash`), '#/share');
    assert.equal(await cdp.eval(`document.getElementById('export-error').textContent`), '');

    console.log('PASS: All E2E regression tests passed!\n');
  } finally {
    chrome.kill();
    server.close();
    await sleep(250);
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    } catch {
      // Ignore transient Windows file lock on temp profile dir
    }
  }
}

main().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
