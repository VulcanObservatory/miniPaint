import { chromium } from 'playwright';

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
p.on('console', (m) => { if (m.type() === 'error') console.log('PAGE:', m.text().slice(0, 200)); });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
const out = await p.evaluate(async () => {
  const mod = await import('/babltest/babl-main.js');
  const Babl = mod.default;
  const m = await Babl({});
  const simd = m._babl_simd_available ? m._babl_simd_available() : null;
  m._babl_init();
  const rgba = m._babl_format('R"G"B"A u8');
  const rgb = m._babl_format('R"G"B u8');
  const conv = m._babl_conversion_new(rgba, rgb, null);
  const W = 4, H = 1;
  const src = m._malloc(W * H * 4);
  const dst = m._malloc(W * H * 3);
  m.HEAPU8.set(new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 9, 9, 9, 0]), src);
  m._babl_process(conv, src, dst, W * H);
  const res = Array.from(m.HEAPU8.slice(dst, dst + W * H * 3));
  m._free(src); m._free(dst);
  return { simd, src: [255,0,0,255, 0,255,0,255, 0,0,255,255, 9,9,9,0], dst: res };
});
console.log(JSON.stringify(out));
await b.close();
