import { chromium } from 'playwright';
import fs from 'node:fs';

const tag = process.argv[2] || 'before';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
await p.evaluate(() => { window.VulcanApp.GUI.modules['assets/browser'].assets(); });
await p.waitForTimeout(500);
await p.fill('.vo-assets-search', 'gato');
await p.keyboard.press('Enter');
// wait for the grid to fill
await p.waitForFunction(() => {
  const s = document.querySelector('.vo-assets-status');
  return s && /resultados/.test(s.textContent);
}, { timeout: 60000 });
await p.waitForTimeout(4000);
const data = await p.evaluate(() => {
  const items = window.VulcanApp.GUI.modules['assets/browser'].items || [];
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const rows = items.map((it) => ({ source: it.source, title: it.title, hit: norm(it.title).indexOf('gato') !== -1 }));
  return {
    total: items.length,
    hits: rows.filter((r) => r.hit).length,
    firstPage: rows.slice(0, 24),
    bySource: rows.reduce((acc, r) => { acc[r.source] = acc[r.source] || { total: 0, hits: 0 }; acc[r.source].total++; if (r.hit) acc[r.source].hits++; return acc; }, {}),
  };
});
console.log(JSON.stringify(data, null, 1));
fs.writeFileSync('/tmp/gato-' + tag + '.json', JSON.stringify(data, null, 1));
await p.screenshot({ path: '/downloads/minipaint-vulcan/assets-gato-' + tag + '.png' });
await b.close();
