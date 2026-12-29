import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
await p.locator('.gs-trigger').first().click();
await p.waitForTimeout(300);
const d = await p.evaluate(() => {
  const m = document.querySelector('.gs-menu');
  const row = m.querySelector('.gs-option');
  const lab = m.querySelector('.gs-option-label');
  const cs = getComputedStyle(lab);
  const csr = getComputedStyle(row);
  const pill = m.querySelector('.gs-pill');
  return {
    text: lab.textContent,
    labColor: cs.color, labSize: cs.fontSize, labDisplay: cs.display, labVis: cs.visibility, labOpacity: cs.opacity,
    rowColor: csr.color, rowH: csr.height, rowDisplay: csr.display,
    pillOpacity: getComputedStyle(pill).opacity, pillTransform: getComputedStyle(pill).transform,
    menuRect: m.getBoundingClientRect().toJSON(), rowRect: row.getBoundingClientRect().toJSON()
  };
});
console.log(JSON.stringify(d, null, 1));
await b.close();
