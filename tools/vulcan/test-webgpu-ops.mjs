// WebGPU vs CPU parity + timing for the gl-bridge kernels.
// Serves nothing itself: run against the staged build on 127.0.0.1:8899.
import { chromium } from 'playwright';
import fs from 'node:fs';

const args = ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=swiftshader', '--enable-webgpu-developer-features'];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
const p = await b.newPage();
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('PAGE:', m.text().slice(0, 220)); });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });

const out = await p.evaluate(async () => {
  const { create_ops, WebGpuOps } = await import('/glbridge/index.js');

  const W = 320, H = 200;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#ff6a3d'); grad.addColorStop(0.5, '#12233a'); grad.addColorStop(1, '#1ee06a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff8ee'; ctx.fillRect(40, 40, 90, 60);
  ctx.beginPath(); ctx.arc(230, 120, 45, 0, Math.PI * 2); ctx.fillStyle = '#ff4b1f'; ctx.fill();
  ctx.fillStyle = '#0b0908'; ctx.font = 'bold 28px sans-serif'; ctx.fillText('VULCAO', 60, 170);
  const base = new Uint8Array(ctx.getImageData(0, 0, W, H).data);

  const diff = (a, b) => {
    let max = 0, sum = 0, over1 = 0, n = 0;
    for (let i = 0; i < a.length; i++) {
      const d = Math.abs(a[i] - b[i]);
      if (d > max) max = d;
      if (d > 1) over1++;
      sum += d; n++;
    }
    return { max, mean: +(sum / n).toFixed(3), over1, channels: n };
  };

  const time = async (fn, runs = 3) => {
    let best = Infinity;
    for (let i = 0; i < runs; i++) {
      const t0 = performance.now();
      await fn();
      best = Math.min(best, performance.now() - t0);
    }
    return +best.toFixed(1);
  };

  const gpu = await WebGpuOps.create();
  const adapter = gpu ? gpu.adapter_info : null;
  const cpu = await create_ops({ prefer: 'cpu' });

  const report = { has_gpu_api: !!navigator.gpu, adapter: adapter ? { vendor: adapter.vendor, architecture: adapter.architecture, device: adapter.device, description: adapter.description } : null };

  if (!gpu) {
    report.verdict = 'no webgpu device, cpu only';
    report.cpu_blur_ms = await time(() => cpu.blur(base, W, H, 6));
    return report;
  }

  const gpu_blur = await gpu.blur(base, W, H, 6);
  const cpu_blur = await cpu.blur(base, W, H, 6);
  const gpu_adj = await gpu.adjust(base, W, H, { brightness: 0.08, contrast: 1.35, saturation: 1.4 });
  const cpu_adj = await cpu.adjust(base, W, H, { brightness: 0.08, contrast: 1.35, saturation: 1.4 });

  report.blur = gpu_blur && cpu_blur ? diff(gpu_blur, cpu_blur) : 'gpu blur returned null';
  report.adjust = gpu_adj && cpu_adj ? diff(gpu_adj, cpu_adj) : 'gpu adjust returned null';
  report.gpu_blur_ms = await time(() => gpu.blur(base, W, H, 6));
  report.cpu_blur_ms = await time(() => cpu.blur(base, W, H, 6));
  report.gpu_adjust_ms = await time(() => gpu.adjust(base, W, H, { brightness: 0.08, contrast: 1.35, saturation: 1.4 }));
  report.cpu_adjust_ms = await time(() => cpu.adjust(base, W, H, { brightness: 0.08, contrast: 1.35, saturation: 1.4 }));

  // a real-size frame, so the numbers mean something for a photo edit
  const BW = 1920, BH = 1080;
  const big = new Uint8Array(BW * BH * 4);
  for (let i = 0; i < BW * BH; i++) {
    const x = i % BW, y = (i / BW) | 0;
    big[i * 4] = (x * 255 / BW) | 0;
    big[i * 4 + 1] = (y * 255 / BH) | 0;
    big[i * 4 + 2] = ((x + y) * 255 / (BW + BH)) | 0;
    big[i * 4 + 3] = 255;
  }
  report.big = {
    gpu_blur_ms: await time(() => gpu.blur(big, BW, BH, 8), 2),
    cpu_blur_ms: await time(() => cpu.blur(big, BW, BH, 8), 1),
    gpu_adjust_ms: await time(() => gpu.adjust(big, BW, BH, { brightness: 0.05, contrast: 1.2, saturation: 1.2 }), 2),
    cpu_adjust_ms: await time(() => cpu.adjust(big, BW, BH, { brightness: 0.05, contrast: 1.2, saturation: 1.2 }), 1),
  };

  // fallback path through the front door, with the device deliberately marked lost
  gpu.lost = true;
  const mixed = await create_ops();
  const fb = await mixed.blur(base, W, H, 6);
  report.fallback = { backend: mixed.backend, matches_cpu: fb ? diff(fb, cpu_blur).max : 'null' };
  gpu.lost = false;

  // visual: original | gpu blur | gpu adjust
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
  if (gpu_blur) draw(gpu_blur, W + 8);
  if (gpu_adj) draw(gpu_adj, W * 2 + 16);
  report.png = outCv.toDataURL('image/png');
  return report;
});

const png = out.png;
delete out.png;
console.log(JSON.stringify(out, null, 2));
if (png) fs.writeFileSync('/downloads/minipaint-vulcan/webgpu-ops.png', Buffer.from(png.split(',')[1], 'base64'));
await b.close();
