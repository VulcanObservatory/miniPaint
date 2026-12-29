import { chromium } from '@playwright/test';
import fs from 'fs';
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
	const m = document.getElementById('middle_area');
	m.style.setProperty('background-image', 'radial-gradient(circle at center, rgba(239,234,226,0.26) 0 1.2px, rgba(0,0,0,0) 1.6px)', 'important');
	m.style.setProperty('background-size', '18px 18px', 'important');
});
await p.waitForTimeout(300);
const buf = await p.screenshot({ clip: { x: 0, y: 140, width: 80, height: 60 } });
fs.writeFileSync('/tmp/p9.png', buf);
await p.screenshot({ path: '/workspace/mp/shots/s-dots.png' });
console.log('done');
await b.close();
