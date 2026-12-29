import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
const keys = await p.evaluate(() => Object.keys(window.VulcanApp.GUI.modules).filter((k) => k.indexOf('tools/') === 0 || k.indexOf('python') !== -1));
console.log(JSON.stringify(keys));
await b.close();
