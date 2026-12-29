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
		cv.width = 900; cv.height = 600;
		const ctx = cv.getContext('2d');
		const g = ctx.createLinearGradient(0, 0, 900, 600);
		g.addColorStop(0, '#ff4b1f'); g.addColorStop(1, '#0b0a09');
		ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 600);
		ctx.fillStyle = '#2fbf6b'; ctx.beginPath(); ctx.arc(450, 300, 140, 0, Math.PI * 2); ctx.fill();
		await window.miniPaint.open(cv, { name: 'post.png' });
	});
	await p.waitForTimeout(900);
	await p.evaluate(() => window.VulcanApp.GUI.modules['tools/python'].python());
	await p.waitForTimeout(300);
	await p.evaluate(() => {
		document.querySelector('.vo-python-code').value = 'from PIL import ImageOps, ImageFilter\nimg = img.filter(ImageFilter.GaussianBlur(6))\nout = ImageOps.mirror(img)\n';
	});
	await p.click('.vo-python-run');
	for (let i = 0; i < 60; i++) {
		await p.waitForTimeout(500);
		const status = await p.evaluate(() => (document.querySelector('.vo-python-status') || {}).textContent || '');
		if (status.indexOf('Pronto') === 0 || status.indexOf('Erro') === 0) break;
	}
	await p.screenshot({ path: `/workspace/mp/shots/python-${label}-panel.png` });
	await p.evaluate(() => document.querySelector('.vo-panel-close').click());
	await p.waitForTimeout(600);
	await p.screenshot({ path: `/workspace/mp/shots/python-${label}-result.png` });
	console.log(label, JSON.stringify({ errors }));
	await c.close();
}
await b.close();
