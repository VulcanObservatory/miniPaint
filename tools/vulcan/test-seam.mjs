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
	cv.width = 400; cv.height = 300;
	const ctx = cv.getContext('2d');
	const g = ctx.createLinearGradient(0, 0, 400, 300);
	g.addColorStop(0, '#ff4b1f'); g.addColorStop(1, '#0b0a09');
	ctx.fillStyle = g; ctx.fillRect(0, 0, 400, 300);
	ctx.fillStyle = '#2fbf6b';
	ctx.beginPath(); ctx.arc(200, 150, 60, 0, Math.PI * 2); ctx.fill();
	await window.miniPaint.open(cv, { name: 'teste.png' });
});
await p.waitForTimeout(700);
const before = await p.evaluate(() => window.Layers.get_sorted_layers().length);
await p.evaluate(() => window.VulcanApp.GUI.modules['image/seam_carve'].seam_carve());
await p.waitForSelector('#popups .popup [data-id="popup_ok"]', { timeout: 5000 });
await p.waitForTimeout(300);
await p.click('#popups .popup [data-id="popup_ok"]');
for (let i = 0; i < 40; i++) {
	await p.waitForTimeout(300);
	const count = await p.evaluate(() => window.Layers.get_sorted_layers().length);
	if (count > 1) break;
}
const after = await p.evaluate(() => window.Layers.get_sorted_layers().length);
const size = await p.evaluate(() => {
	const canvas = window.VulcanApp.Layers.convert_layer_to_canvas();
	return { w: canvas.width, h: canvas.height };
});
await p.screenshot({ path: '/workspace/mp/shots/seam-carve.png' });
console.log(JSON.stringify({ before, after, size, errors }));
await b.close();
