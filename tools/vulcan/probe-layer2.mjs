import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(900);
await p.evaluate(async () => {
	const cv = document.createElement('canvas');
	cv.width = 300; cv.height = 200;
	cv.getContext('2d').fillRect(0, 0, 300, 200);
	await window.miniPaint.open(cv, { name: 't.png' });
});
await p.waitForTimeout(800);
const out = await p.evaluate(() => {
	const layers = window.Layers.get_sorted_layers();
	const l = layers[layers.length - 1];
	const mod = window.VulcanApp.GUI.modules['tools/python'];
	return {
		count: layers.length,
		layerKeys: Object.keys(l).slice(0, 20),
		linkKeys: l.link ? Object.keys(l.link).slice(0, 20) : null,
		domType: l.link && l.link.dom && l.link.dom.tagName,
		canvasCtor: l.link && l.link.canvas && l.link.canvas.constructor && l.link.canvas.constructor.name,
		modLayerPng: typeof mod.layer_png,
		png: (() => { try { const v = mod.layer_png(); return v ? v.slice(0, 30) : null; } catch (e) { return 'error ' + e.message; } })(),
	};
});
console.log(JSON.stringify(out));
await b.close();
