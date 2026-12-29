import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await c.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 140)));
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(800);
await p.evaluate(async () => {
	const cv = document.createElement('canvas');
	cv.width = 240; cv.height = 160;
	const c2 = cv.getContext('2d');
	c2.fillStyle = '#804020'; c2.fillRect(0, 0, 240, 160);
	await window.miniPaint.open(cv, { name: 't.png' });
});
await p.waitForTimeout(600);
await p.evaluate(() => window.VulcanPython.python());
await p.waitForTimeout(300);
await p.evaluate(() => { const t = document.querySelector('.vo-python-gimp-toggle'); t.checked = true; t.dispatchEvent(new Event('change')); });
const script = [
	'drawable = pdb.gimp_image_get_active_layer(gimp_image)',
	'pdb.gimp_drawable_brightness_contrast(drawable, 0.2, 0.0)',
	'pdb.gimp_drawable_desaturate(drawable, 1)',
].join('\n');
await p.fill('.vo-python-code', script);
await p.click('.vo-python-run');
let status = '';
for (let i = 0; i < 40; i++) {
	await p.waitForTimeout(500);
	status = await p.evaluate(() => (document.querySelector('.vo-python-status') || {}).textContent || '');
	if (status.indexOf('Pronto') === 0 || status.indexOf('Erro') === 0) break;
}
const out = await p.evaluate(() => (document.querySelector('.vo-python-out') || {}).textContent || '');
await p.screenshot({ path: '/workspace/mp/shots/gimp-panel.png' });
await p.evaluate(() => document.querySelector('.vo-panel-close').click());
await p.waitForTimeout(400);
const pixel = await p.evaluate(() => {
	const canvas = window.VulcanApp.Layers.convert_layer_to_canvas();
	return Array.from(canvas.getContext('2d').getImageData(5, 5, 1, 1).data);
});
const layers = await p.evaluate(() => window.Layers.get_sorted_layers().length);
console.log(JSON.stringify({ status, pixel, layers, out: out.slice(0, 300), errors }));
await b.close();
