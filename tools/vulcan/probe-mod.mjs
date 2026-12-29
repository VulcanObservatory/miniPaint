import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1200);
const out = await p.evaluate(() => {
	const keys = Object.keys(window.VulcanApp.GUI.modules || {});
	return {
		total: keys.length,
		effects: keys.filter((k) => k.indexOf('effects/') === 0).slice(0, 12),
		distort: keys.filter((k) => k.indexOf('pinch') !== -1 || k.indexOf('sphere') !== -1 || k.indexOf('ripple') !== -1),
		menuLabels: Array.from(document.querySelectorAll('#main_menu .menu_bar > li > a')).map((a) => a.textContent.trim()).slice(0, 12),
	};
});
console.log(JSON.stringify(out));
await b.close();
