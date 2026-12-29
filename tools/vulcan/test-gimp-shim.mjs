import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await c.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(900);
await p.evaluate(async () => {
	const cv = document.createElement('canvas');
	cv.width = 300; cv.height = 200;
	const ctx = cv.getContext('2d');
	ctx.fillStyle = '#804020'; ctx.fillRect(0, 0, 300, 200);
	await window.miniPaint.open(cv, { name: 't.png' });
});
await p.waitForTimeout(700);
await p.evaluate(() => window.VulcanApp.GUI.modules['tools/python'].python());
await p.waitForTimeout(300);
await p.check('.vo-python-gimp-toggle');
await p.waitForTimeout(200);
const code = await p.evaluate(() => document.querySelector('.vo-python-code').value);
await p.click('.vo-python-run');
let status = '';
for (let i = 0; i < 40; i++) {
	await p.waitForTimeout(500);
	status = await p.evaluate(() => (document.querySelector('.vo-python-status') || {}).textContent || '');
	if (status.indexOf('Pronto') === 0 || status.indexOf('Erro') === 0) break;
}
const out = await p.evaluate(() => (document.querySelector('.vo-python-out') || {}).textContent || '');
await p.evaluate(() => document.querySelector('.vo-panel-close').click());
await p.waitForTimeout(400);
const pixel = await p.evaluate(() => {
	const canvas = window.VulcanApp.Layers.convert_layer_to_canvas();
	return Array.from(canvas.getContext('2d').getImageData(5, 5, 1, 1).data);
});
const layers = await p.evaluate(() => window.Layers.get_sorted_layers().length);
await p.screenshot({ path: '/workspace/mp/shots/gimp-shim.png' });
console.log(JSON.stringify({ sample: code.split('\n')[0], status, pixel, layers, out: out.slice(0, 400), errors }));
await b.close();
