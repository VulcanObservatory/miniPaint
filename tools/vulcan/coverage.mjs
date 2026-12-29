import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await c.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1500);
const out = await p.evaluate(() => {
	const items = Array.from(document.querySelectorAll('.sidebar_left .item')).map((i) => ({ id: i.id, group: i.dataset.groups, label: (i.querySelector('.vo-tool-name') || {}).textContent }));
	const dock = Array.from(document.querySelectorAll('.vo-family')).map((b) => b.dataset.family || b.textContent.trim());
	return { total: items.length, items, dock, has_all_button: !!document.querySelector('.vo-family-all') };
});
console.log(JSON.stringify(out));
console.log('errors', errors);
await b.close();
