import { chromium } from 'playwright';
import fs from 'node:fs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(600);
await p.evaluate(() => { window.VulcanApp.GUI.modules['assets/browser'].assets(); });
await p.waitForTimeout(400);
await p.fill('.vo-assets-search', 'gato');
await p.keyboard.press('Enter');
await p.waitForFunction(() => /resultados/.test(document.querySelector('.vo-assets-status').textContent), { timeout: 60000 });
await p.waitForTimeout(4000);
const data = await p.evaluate(() => {
  const items = (window.VulcanApp.GUI.modules['assets/browser'].items || []).slice(0, 13);
  return items.map((it) => ({ title: it.title, thumb: it.thumb, source: it.source }));
});
console.log(JSON.stringify(data, null, 1));
// computed style of one rendered img
const style = await p.evaluate(() => {
  const img = document.querySelector('.vo-asset-thumb img.vo-asset-icon') || document.querySelector('.vo-asset-thumb img');
  if (!img) return null;
  const cs = getComputedStyle(img);
  return { filter: cs.filter, mixBlendMode: cs.mixBlendMode, opacity: cs.opacity, src: img.currentSrc || img.src };
});
console.log('computed:', JSON.stringify(style));
fs.writeFileSync('/tmp/thumbs.json', JSON.stringify(data, null, 1));
await b.close();
