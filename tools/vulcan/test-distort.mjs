import { chromium } from '@playwright/test';

const BASE = 'http://127.0.0.1:8899/';
const OUT = '/workspace/mp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 160)));

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await page.waitForTimeout(600);

await page.evaluate(async () => {
	const c = document.createElement('canvas');
	c.width = 700; c.height = 700;
	const ctx = c.getContext('2d');
	ctx.fillStyle = '#101010'; ctx.fillRect(0, 0, 700, 700);
	for (let i = 0; i < 700; i += 20) {
		ctx.fillStyle = i % 40 === 0 ? '#ff4b1f' : '#2fbf6b';
		ctx.fillRect(i, 0, 10, 700);
	}
	ctx.strokeStyle = '#efeae2'; ctx.lineWidth = 6;
	ctx.strokeRect(30, 30, 640, 640);
	await window.miniPaint.open(c, { name: 'grid.png' });
});
await page.waitForTimeout(500);

const hash = () => page.evaluate(() => {
	const url = document.getElementById('canvas_minipaint').toDataURL();
	return url.length + ':' + url.slice(2000, 2060);
});

const out = {};
for (const [path, label] of [['effects/pinch.pinch','pinch'],['effects/sphere.sphere','sphere'],['effects/ripple.ripple','ripple'],['effects/wave.wave','wave'],['effects/polar.polar','polar'],['effects/offset.offset','offset'],['effects/high_pass.high_pass','high_pass'],['effects/minmax.minmax','minmax'],['effects/vibrance.vibrance','vibrance']]) {
	const before = await hash();
	await page.evaluate((p) => {
		const mod = p.slice(0, p.lastIndexOf('.'));
		const fn = p.slice(p.lastIndexOf('.') + 1);
		window.VulcanApp.GUI.modules[mod][fn]();
	}, path);
	await page.waitForSelector('#popups .popup [data-id="popup_ok"]', { timeout: 5000 });
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${OUT}/distort-dialog-${label}.png` });
	await page.click('#popups .popup [data-id="popup_ok"]');
	await page.waitForTimeout(900);
	const after = await hash();
	out[label] = { changed: before !== after };
	await page.screenshot({ path: `${OUT}/distort-${label}.png` });
}
out.errors = errors;
console.log(JSON.stringify(out));
await browser.close();
