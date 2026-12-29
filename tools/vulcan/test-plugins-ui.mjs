import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [label, viewport, mobile] of [['desktop', { width: 1280, height: 800 }, false], ['phone', { width: 390, height: 844 }, true]]) {
	const c = await b.newContext({ viewport, hasTouch: mobile, isMobile: mobile });
	const p = await c.newPage();
	const errors = [];
	p.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
	await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
	await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
	await p.waitForTimeout(900);
	await p.evaluate(async () => {
		const cv = document.createElement('canvas');
		cv.width = 600; cv.height = 400;
		const ctx = cv.getContext('2d');
		const g = ctx.createLinearGradient(0, 0, 600, 400);
		g.addColorStop(0, '#ff4b1f'); g.addColorStop(1, '#0b0a09');
		ctx.fillStyle = g; ctx.fillRect(0, 0, 600, 400);
		await window.miniPaint.open(cv, { name: 'post.png' });
	});
	await p.waitForTimeout(700);
	await p.evaluate(() => window.VulcanApp.GUI.modules['tools/plugins'].plugins());
	await p.waitForTimeout(500);
	const count = await p.evaluate(() => document.querySelectorAll('.vo-plugin-card').length);
	await p.screenshot({ path: '/workspace/mp/shots/plugins-' + label + '.png' });
	await p.click('.vo-plugin-card .vo-plugin-run');
	await p.waitForTimeout(800);
	const status = await p.evaluate(() => (document.querySelector('.vo-plugins-status') || {}).textContent || '');
	await p.screenshot({ path: '/workspace/mp/shots/plugins-' + label + '-ran.png' });
	console.log(label, JSON.stringify({ count, status, errors }));
	await c.close();
}
await b.close();
