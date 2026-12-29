import { chromium } from '@playwright/test';

const OUT = '/workspace/mp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 160)));

await page.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await page.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await page.waitForTimeout(1000);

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
await page.waitForTimeout(800);

const hash = () => page.evaluate(() => {
	const url = document.getElementById('canvas_minipaint').toDataURL();
	return url.length + ':' + url.slice(2000, 2060);
});

const out = {};
for (const label of ['Bulge / Pinch', 'Sphere', 'Ripple']) {
	const before = await hash();
	await page.click('#main_menu .menu_bar > li > a:text-is("Efeitos")');
	await page.waitForTimeout(300);
	await page.click('.menu_dropdown li a:text-is("Distort")');
	await page.waitForTimeout(300);
	const item = await page.$(`.menu_dropdown li a:text-is("${label}")`);
	if (!item) {
		out[label] = { opened: false };
		await page.keyboard.press('Escape');
		continue;
	}
	await item.click();
	await page.waitForTimeout(900);
	const dialog = await page.$('#popups .popup [data-id="popup_ok"]');
	if (!dialog) {
		out[label] = { opened: false, dialog: false };
		continue;
	}
	await page.screenshot({ path: `${OUT}/distort-dialog-${label.replace(/[^a-z]/gi, '')}.png` });
	await dialog.click();
	await page.waitForTimeout(1200);
	out[label] = { opened: true, changed: before !== (await hash()) };
	await page.screenshot({ path: `${OUT}/distort-${label.replace(/[^a-z]/gi, '')}.png` });
}
console.log(JSON.stringify({ out, errors }));
await browser.close();
