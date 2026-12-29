import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1500);
const out = await p.evaluate(() => {
	const e = document.elementFromPoint(10, 180);
	const chain = [];
	let n = e;
	while (n && chain.length < 5) { const cs = getComputedStyle(n); chain.push({ tag: n.tagName, id: n.id, cls: String(n.className).slice(0, 30), bg: cs.backgroundColor, img: cs.backgroundImage.slice(0, 40) }); n = n.parentElement; }
	const m = document.getElementById('middle_area');
	const cs = getComputedStyle(m);
	return { chain, mid: { bg: cs.backgroundColor, img: cs.backgroundImage.slice(0, 60), size: cs.backgroundSize } };
});
console.log(JSON.stringify(out));
await b.close();
