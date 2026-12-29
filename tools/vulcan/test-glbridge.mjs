import { chromium } from 'playwright';
import fs from 'node:fs';

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
p.on('console', (m) => { if (m.type() === 'error') console.log('PAGE:', m.text().slice(0, 200)); });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
const out = await p.evaluate(async () => {
  const mod = await import('/ops-test.js');
  const m = await mod.default();
  const W = 320, H = 200;

  // a test image: colour gradient + hard-edged shapes + text, so blur and colour changes are visible
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#ff6a3d'); grad.addColorStop(0.5, '#12233a'); grad.addColorStop(1, '#1ee06a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff8ee';
  ctx.fillRect(40, 40, 90, 60);
  ctx.beginPath(); ctx.arc(230, 120, 45, 0, Math.PI * 2); ctx.fillStyle = '#ff4b1f'; ctx.fill();
  ctx.fillStyle = '#0b0908'; ctx.font = 'bold 28px sans-serif'; ctx.fillText('VULCAO', 60, 170);
  const src = ctx.getImageData(0, 0, W, H);
  const base = new Uint8Array(src.data);

  const run = (fn) => {
    const ptr = m._malloc(W * H * 4);
    m.HEAPU8.set(base, ptr);
    const t0 = performance.now();
    fn(ptr);
    const ms = performance.now() - t0;
    const res = m.HEAPU8.slice(ptr, ptr + W * H * 4);
    m._free(ptr);
    return { res, ms };
  };

  const blurred = run((ptr) => m._blur_rgba(ptr, W, H, 6));
  const adjusted = run((ptr) => m._adjust_rgba(ptr, W, H, 0.08, 1.35, 1.4));

  // sharpness = mean absolute difference between neighbouring pixels; blur must lower it a lot
  const sharp = (data) => {
    let sum = 0, n = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W - 1; x += 2) {
      const i = (y * W + x) * 4;
      sum += Math.abs(data[i] - data[i + 4]) + Math.abs(data[i + 1] - data[i + 5]) + Math.abs(data[i + 2] - data[i + 6]);
      n++;
    }
    return +(sum / n).toFixed(2);
  };
  const mean = (data) => {
    let s = 0;
    for (let i = 0; i < data.length; i += 4) s += (data[i] + data[i + 1] + data[i + 2]) / 3;
    return +(s / (data.length / 4)).toFixed(1);
  };

  const put = (data, dx) => {
    const img = new ImageData(new Uint8ClampedArray(data), W, H);
    ctx.putImageData(img, dx, 0);
  };
  const outCv = document.createElement('canvas');
  outCv.width = W * 3 + 16; outCv.height = H;
  const octx = outCv.getContext('2d');
  octx.fillStyle = '#000'; octx.fillRect(0, 0, outCv.width, outCv.height);
  const draw = (data, dx) => {
    const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
    tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data), W, H), 0, 0);
    octx.drawImage(tmp, dx, 0);
  };
  draw(base, 0);
  draw(blurred.res, W + 8);
  draw(adjusted.res, W * 2 + 16);

  return {
    blur_ms: +blurred.ms.toFixed(1),
    adjust_ms: +adjusted.ms.toFixed(1),
    sharpness: { original: sharp(base), blurred: sharp(blurred.res), adjusted: sharp(adjusted.res) },
    mean: { original: mean(base), blurred: mean(blurred.res), adjusted: mean(adjusted.res) },
    png: outCv.toDataURL('image/png'),
  };
});
console.log('blur_ms', out.blur_ms, 'adjust_ms', out.adjust_ms);
console.log('sharpness', JSON.stringify(out.sharpness));
console.log('mean', JSON.stringify(out.mean));
fs.writeFileSync('/downloads/minipaint-vulcan/glbridge-ops.png', Buffer.from(out.png.split(',')[1], 'base64'));
await b.close();
