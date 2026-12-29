import { chromium } from 'playwright';

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1000);

// dark (vulcan) baseline
await p.screenshot({ path: '/downloads/minipaint-vulcan/theme-1-dark.png' });

// light
await p.evaluate(() => { window.VulcanApp.GUI.change_theme('light'); });
await p.waitForTimeout(900);
await p.screenshot({ path: '/downloads/minipaint-vulcan/theme-2-light.png' });

// light + image open + assets docked with real photos
await p.evaluate(() => { window.VulcanApp.GUI.modules['assets/browser'].assets(); });
await p.waitForTimeout(400);
await p.fill('.vo-assets-search', 'gato');
await p.keyboard.press('Enter');
await p.waitForFunction(() => /resultados/.test(document.querySelector('.vo-assets-status').textContent), { timeout: 60000 }).catch(() => {});
await p.waitForTimeout(3500);
const first = await p.$('.vo-asset');
if (first) { await first.click(); }
await p.waitForTimeout(2500);
await p.screenshot({ path: '/downloads/minipaint-vulcan/theme-3-light-assets.png' });

// toggle back and forth live
await p.evaluate(() => { window.VulcanApp.GUI.change_theme('vulcan'); });
await p.waitForTimeout(700);
await p.screenshot({ path: '/downloads/minipaint-vulcan/theme-4-back-dark.png' });

const state = await p.evaluate(() => ({
  bodyClass: document.body.className,
  filterBody: getComputedStyle(document.body).filter,
  filterCanvas: getComputedStyle(document.getElementById('canvas_minipaint')).filter,
  filterImg: (() => { const i = document.querySelector('.vo-asset-thumb img'); return i ? getComputedStyle(i).filter : null; })(),
}));
console.log(JSON.stringify(state));
await b.close();
