import { chromium } from 'playwright';

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
// make sure there is an image to edit next to the panel
await p.evaluate(() => { window.VulcanApp.GUI.modules['image/zoom'].zoom(); }).catch(() => {});
await p.evaluate(() => { window.VulcanApp.GUI.modules['assets/browser'].assets(); });
await p.waitForTimeout(600);
const docked = await p.evaluate(() => {
  const panel = document.querySelector('.vo-assets');
  const r = panel.getBoundingClientRect();
  const canvas = document.getElementById('canvas_minipaint').getBoundingClientRect();
  return { dockedClass: panel.classList.contains('vo-docked'), panel: { x: Math.round(r.x), w: Math.round(r.width) }, canvas: { x: Math.round(canvas.x), w: Math.round(canvas.width) }, bodyClass: document.body.classList.contains('vo-assets-docked') };
});
console.log('docked:', JSON.stringify(docked));
await p.fill('.vo-assets-search', 'gato');
await p.keyboard.press('Enter');
await p.waitForFunction(() => /resultados/.test(document.querySelector('.vo-assets-status').textContent), { timeout: 60000 });
await p.waitForTimeout(3500);
await p.screenshot({ path: '/downloads/minipaint-vulcan/assets-dock-1.png' });

// one click on the first photo card: it should land as a new layer, panel stays open
const before = await p.evaluate(() => window.VulcanApp.Layers.get_layers().length);
await p.click('.vo-asset');
await p.waitForFunction((n) => window.VulcanApp.Layers.get_layers().length > n, before, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(1200);
const after = await p.evaluate(() => ({ layers: window.VulcanApp.Layers.get_layers().length, open: document.querySelector('.vo-assets').classList.contains('vo-open') }));
console.log('layers before:', before, 'after:', JSON.stringify(after));
await p.screenshot({ path: '/downloads/minipaint-vulcan/assets-dock-2-added.png' });

// the modal view is still reachable through the toggle
await p.click('.vo-assets-mode');
await p.waitForTimeout(600);
const modal = await p.evaluate(() => {
  const panel = document.querySelector('.vo-assets');
  const r = panel.getBoundingClientRect();
  return { dockedClass: panel.classList.contains('vo-docked'), x: Math.round(r.x), w: Math.round(r.width), bodyClass: document.body.classList.contains('vo-assets-docked') };
});
console.log('modal:', JSON.stringify(modal));
await p.screenshot({ path: '/downloads/minipaint-vulcan/assets-dock-3-modal.png' });
await b.close();
