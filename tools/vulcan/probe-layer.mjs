import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1000);
const out = await p.evaluate(() => {
	const layer = window.VulcanApp.Layers ? null : null;
	const l = (window.config || {}).layer;
	const keys = l ? Object.keys(l) : [];
	const link = l && l.link ? Object.keys(l.link) : [];
	return { keys, link, domType: l && l.link && l.link.dom && l.link.dom.tagName, canvasType: l && l.link && l.link.canvas && typeof l.link.canvas };
});
console.log(JSON.stringify(out));
await b.close();
