import { chromium } from 'playwright';
import fs from 'node:fs';

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
p.on('console', m => { if (m.type() === 'error') console.log('PAGE ERR:', m.text().slice(0, 300)); });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });

const out = await p.evaluate(async () => {
  const mod = await import('/synth-test.js');
  const m = await mod.default();
  const W = 96, H = 96;
  const rgba = new Uint8Array(W * H * 4);
  // pattern: colored diagonal stripes + a circle, fully opaque
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const d = Math.hypot(x - 48, y - 48);
    rgba[i] = (x * 2) % 256;
    rgba[i + 1] = (y * 2) % 256;
    rgba[i + 2] = d < 20 ? 240 : 40;
    rgba[i + 3] = 255;
  }
  const mask = new Uint8Array(W * H);
  const hole = { x0: 36, y0: 36, x1: 60, y1: 60 };
  for (let y = hole.y0; y < hole.y1; y++) for (let x = hole.x0; x < hole.x1; x++) {
    const i = y * W + x;
    mask[i] = 255;
    rgba[i * 4] = 0; rgba[i * 4 + 1] = 0; rgba[i * 4 + 2] = 0; rgba[i * 4 + 3] = 0;
  }
  const before = rgba.slice();

  const pRgba = m._malloc(rgba.length);
  const pMask = m._malloc(mask.length);
  m.HEAPU8.set(rgba, pRgba);
  m.HEAPU8.set(mask, pMask);
  const t0 = performance.now();
  const rc = m._vulcan_synth(pRgba, pMask, W, H, 9, 200, 1, 1);
  const ms = Math.round(performance.now() - t0);
  const res = m.HEAPU8.slice(pRgba, pRgba + rgba.length);
  m._free(pRgba); m._free(pMask);

  // stats inside the hole
  let filled = 0, total = 0, alphaSum = 0;
  for (let y = hole.y0; y < hole.y1; y++) for (let x = hole.x0; x < hole.x1; x++) {
    const i = y * W + x;
    total++;
    alphaSum += res[i * 4 + 3];
    if (res[i * 4] || res[i * 4 + 1] || res[i * 4 + 2]) filled++;
  }
  // outside hole must be untouched
  let changedOutside = 0;
  for (let i = 0; i < W * H; i++) {
    if (mask[i]) continue;
    for (let c = 0; c < 4; c++) if (res[i * 4 + c] !== before[i * 4 + c]) { changedOutside++; break; }
  }

  // compose a side-by-side PNG
  const cv = document.createElement('canvas');
  cv.width = W * 2 + 8; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  const put = (data, dx) => {
    const img = ctx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const a = data[i * 4 + 3] / 255;
      img.data[i * 4] = data[i * 4] * a + 0;
      img.data[i * 4 + 1] = data[i * 4 + 1] * a;
      img.data[i * 4 + 2] = data[i * 4 + 2] * a;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, dx, 0);
  };
  put(before, 0);
  put(res, W + 8);
  return { rc, ms, filled, total, alphaSum, changedOutside, png: cv.toDataURL('image/png') };
});

console.log('rc', out.rc, 'ms', out.ms, 'filled', out.filled + '/' + out.total, 'alphaSum', out.alphaSum, 'changedOutside', out.changedOutside);
fs.writeFileSync('/downloads/minipaint-vulcan/synth-test.png', Buffer.from(out.png.split(',')[1], 'base64'));
await b.close();
