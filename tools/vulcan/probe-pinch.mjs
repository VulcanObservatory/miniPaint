import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1000);
const out = await p.evaluate(() => {
	const cls = window.VulcanApp.GUI.modules['effects/pinch'];
	const inst = new cls.default();
	const cv = document.createElement('canvas');
	cv.width = 60; cv.height = 60;
	const ctx = cv.getContext('2d');
	ctx.fillStyle = '#ff4b1f'; ctx.fillRect(0, 0, 60, 60);
	let result = null, error = null;
	try {
		result = inst.change(cv, { amount: -0.5, radius: 50, x: 50, y: 50 });
	} catch (e) { error = String(e); }
	return { error, type: result && result.constructor && result.constructor.name, hasGlfx: typeof inst.glfx };
});
console.log(JSON.stringify(out));
await b.close();
