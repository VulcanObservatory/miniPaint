import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1500);
const out = await p.evaluate(() => {
	const rect = (id) => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) }; };
	const bg = document.getElementById('canvas_minipaint_background');
	return {
		canvas: rect('canvas_minipaint'), wrapper: rect('canvas_wrapper'), bgEl: rect('canvas_minipaint_background'),
		bgClass: bg ? bg.className : null, bgComputed: bg ? getComputedStyle(bg).backgroundColor : null,
		middle: rect('middle_area'),
	};
});
console.log(JSON.stringify(out));
await b.close();
