import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1500);
const out = await p.evaluate(() => {
	const el = document.elementFromPoint(195, 200);
	const info = (e) => e ? { tag: e.tagName, id: e.id, cls: String(e.className).slice(0, 40), bg: getComputedStyle(e).backgroundColor } : null;
	const chain = [];
	let n = el;
	while (n && chain.length < 6) { chain.push(info(n)); n = n.parentElement; }
	const sheet = document.querySelector('.sidebar_left');
	const cs = sheet ? getComputedStyle(sheet) : null;
	return { chain, sheet: cs ? { top: cs.top, bottom: cs.bottom, height: cs.height, maxHeight: cs.maxHeight, position: cs.position } : null };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
