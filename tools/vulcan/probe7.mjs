import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1200);
await p.evaluate(async () => {
	const cv = document.createElement('canvas');
	cv.width = 1080; cv.height = 1350;
	const ctx = cv.getContext('2d');
	const g = ctx.createLinearGradient(0, 0, 1080, 1350);
	g.addColorStop(0, '#ff4b1f'); g.addColorStop(1, '#0b0a09');
	ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1350);
	await window.miniPaint.open(cv, { name: 'post.png' });
});
await p.waitForTimeout(1400);
await p.evaluate(() => {
	const el = document.getElementById('canvas_minipaint');
	el.style.backgroundColor = '#080706';
	el.style.backgroundImage = 'radial-gradient(rgba(239,234,226,.18) 1.2px, transparent 1.2px)';
	el.style.backgroundSize = '18px 18px';
});
await p.waitForTimeout(400);
await p.screenshot({ path: '/tmp/dot-test.png' });
await b.close();
