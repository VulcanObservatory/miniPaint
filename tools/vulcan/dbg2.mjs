import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8899/');
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(2500);
const out = await p.evaluate(() => {
	const items = Array.from(document.querySelectorAll('.sidebar_left .item')).slice(0, 6);
	return items.map((i) => ({ id: i.id, label: i.querySelector('.vo-tool-name') ? i.querySelector('.vo-tool-name').textContent : null }));
});
console.log(JSON.stringify(out));
await b.close();
