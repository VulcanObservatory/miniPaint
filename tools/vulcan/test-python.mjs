import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await c.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 140)));
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1000);
await p.evaluate(async () => {
	const cv = document.createElement('canvas');
	cv.width = 400; cv.height = 300;
	const ctx = cv.getContext('2d');
	ctx.fillStyle = '#804020'; ctx.fillRect(0, 0, 400, 300);
	await window.miniPaint.open(cv, { name: 'teste.png' });
});
await p.waitForTimeout(800);
const before = await p.evaluate(() => window.Layers.get_sorted_layers().length);
await p.evaluate(() => window.VulcanApp.GUI.modules['tools/python'].python());
await p.waitForTimeout(400);
await p.click('.vo-python-run');
let status = '';
for (let i = 0; i < 90; i++) {
	await p.waitForTimeout(1000);
	status = await p.evaluate(() => (document.querySelector('.vo-python-status') || {}).textContent || '');
	if (status.indexOf('Pronto.') === 0 || status.indexOf('Erro') === 0) break;
}
const after = await p.evaluate(() => window.Layers.get_sorted_layers().length);
await p.evaluate(() => document.querySelector('.vo-panel-close').click());
await p.waitForTimeout(500);
const pixel = await p.evaluate(() => {
	const canvas = window.VulcanApp.Layers.convert_layer_to_canvas();
	const ctx = canvas.getContext('2d');
	return { active: Array.from(ctx.getImageData(5, 5, 1, 1).data) };
});
const out = await p.evaluate(() => (document.querySelector('.vo-python-out') || {}).textContent || '');
await p.screenshot({ path: '/workspace/mp/shots/python-panel.png' });
console.log(JSON.stringify({ before, after, status, pixel, out: out.slice(0, 300), errors }));
await b.close();
