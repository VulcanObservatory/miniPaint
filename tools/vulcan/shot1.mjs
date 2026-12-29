import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const p = await c.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1800);
await p.screenshot({ path: '/workspace/mp/shots/q-main.png' });
// open the Pintar sheet
await p.click('.vo-family[data-family="Pintar"]');
await p.waitForTimeout(700);
await p.screenshot({ path: '/workspace/mp/shots/q-sheet.png' });
console.log('errors', errors);
await b.close();
