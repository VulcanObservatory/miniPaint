import { chromium } from 'playwright';
const OUT = '/workspace/minipaint-vulcan/';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2200);

const box = await page.evaluate(() => {
  const s = document.querySelector('.elastic-slider');
  const r = s.querySelector('.elastic-slider__hit').getBoundingClientRect();
  const panel = s.closest('#preview') || s.parentElement;
  const pr = panel.getBoundingClientRect();
  return { hit: { x: r.x, y: r.y, w: r.width, h: r.height }, panel: { x: pr.x, y: pr.y, w: pr.width, h: pr.height } };
});
console.log('BOX', JSON.stringify(box));
const clip = { x: Math.max(0, box.panel.x - 8), y: Math.max(0, box.panel.y - 8), width: Math.min(1440 - Math.max(0, box.panel.x - 8), box.panel.w + 16), height: 200 };

const readZoom = () => page.evaluate(() => ({
  value: document.querySelector('#zoom_range').value,
  label: (document.querySelector('#zoom_range').closest('.canvas_preview_details') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 80),
  scale: (() => { const c = document.querySelector('#canvas_mini_wrapper'); return c ? getComputedStyle(c).transform : null; })()
}));
console.log('BEFORE', JSON.stringify(await readZoom()));
await page.screenshot({ path: OUT + 'slider-zoom-rest.png', clip });

const y = box.hit.y + box.hit.h / 2;
await page.mouse.move(box.hit.x + box.hit.w * 0.5, y);
await page.waitForTimeout(300);
await page.screenshot({ path: OUT + 'slider-zoom-hover.png', clip });
await page.mouse.down();
await page.mouse.move(box.hit.x + box.hit.w * 0.62, y, { steps: 8 });
await page.waitForTimeout(120);
await page.screenshot({ path: OUT + 'slider-zoom-drag.png', clip });
await page.mouse.move(box.hit.x + box.hit.w * 1.1, y, { steps: 10 });
await page.waitForTimeout(80);
await page.screenshot({ path: OUT + 'slider-zoom-stretch.png', clip });
await page.mouse.up();
await page.waitForTimeout(500);
await page.screenshot({ path: OUT + 'slider-zoom-after.png', clip });
console.log('AFTER', JSON.stringify(await readZoom()));
await page.screenshot({ path: OUT + 'slider-zoom-full.png' });
await browser.close();
