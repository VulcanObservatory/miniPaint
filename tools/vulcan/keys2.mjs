import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await c.newPage();
const errors = [];
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
p.on('pageerror', (e) => errors.push('pageerror ' + String(e).slice(0, 200)));
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(2500);
const out = await p.evaluate(() => {
	const keys = Object.keys(window.VulcanApp.GUI.modules);
	return { total: keys.length, hasPython: keys.indexOf('tools/python') !== -1, sample: keys.slice(0, 12), vulcanPython: !!window.VulcanPython };
});
console.log(JSON.stringify({ out, errors: errors.slice(0, 4) }));
await b.close();
