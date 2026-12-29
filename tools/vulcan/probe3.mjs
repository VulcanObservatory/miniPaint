import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1500);
const out = await p.evaluate(() => {
	const attrs = document.getElementById('action_attributes');
	const r = attrs.getBoundingClientRect();
	const first = attrs.querySelector('.item');
	const fr = first.getBoundingClientRect();
	const lbl = first.querySelector('label');
	const lr = lbl ? lbl.getBoundingClientRect() : null;
	const inp = first.querySelector('select, input');
	const ir = inp ? inp.getBoundingClientRect() : null;
	return {
		attrs: { x: r.x, y: r.y, w: r.width, h: r.height, scrollW: attrs.scrollWidth, scrollLeft: attrs.scrollLeft },
		first: { x: fr.x, y: fr.y, w: fr.width, h: fr.height },
		label: lr && { x: lr.x, y: lr.y, w: lr.width, h: lr.height, color: getComputedStyle(lbl).color, fs: getComputedStyle(lbl).fontSize },
		input: ir && { x: ir.x, y: ir.y, w: ir.width, h: ir.height, display: getComputedStyle(inp).display },
	};
});
console.log(JSON.stringify(out, null, 1));
await b.close();
