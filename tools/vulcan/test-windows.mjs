import { chromium } from '@playwright/test';
const OUT = '/workspace/mp/shots';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const context = await b.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
await page.goto('http://127.0.0.1:8899/');
await page.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await page.evaluate(async () => {
	const c = document.createElement('canvas'); c.width = 900; c.height = 620;
	const x = c.getContext('2d');
	const g = x.createLinearGradient(0, 0, 900, 620);
	g.addColorStop(0, '#ffb077'); g.addColorStop(0.5, '#ff4b1f'); g.addColorStop(1, '#1a0a04');
	x.fillStyle = g; x.fillRect(0, 0, 900, 620);
	x.fillStyle = '#2fbf6b'; x.beginPath(); x.arc(620, 200, 110, 0, Math.PI * 2); x.fill();
	await window.miniPaint.open(c, { name: 'teste.png' });
});
await page.waitForTimeout(800);

// 1. float the Layers panel by dragging its title onto the canvas
const title = page.locator('.sidebar_right .block[data-panel="layers"] h2').first();
const box = await title.boundingBox();
await page.mouse.move(box.x + 40, box.y + 10);
await page.mouse.down();
await page.mouse.move(420, 220, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(600);
const floating = await page.evaluate(() => {
	const el = document.querySelector('#floating_panels .block');
	return el ? { name: el.dataset.panel, w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) } : null;
});

// 2. resize it with the grip
const grip = page.locator('#floating_panels .block .vo-grip').first();
const gbox = await grip.boundingBox();
if (gbox) {
	await page.mouse.move(gbox.x + 8, gbox.y + 8);
	await page.mouse.down();
	await page.mouse.move(gbox.x + 150, gbox.y + 130, { steps: 12 });
	await page.mouse.up();
}
await page.waitForTimeout(400);
const resized = await page.evaluate(() => {
	const el = document.querySelector('#floating_panels .block');
	return el ? { w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height), saved: localStorage.getItem('vulcan_window_sizes') } : null;
});
await page.screenshot({ path: `${OUT}/d-floating-panel.png` });

// 3. dialog as a window + resize
await page.click('#vo_plugins');
await page.waitForTimeout(600);
const dialog_before = await page.evaluate(() => {
	const el = document.querySelector('#popups .popup');
	const r = el.getBoundingClientRect();
	return { w: Math.round(r.width), h: Math.round(r.height), has_grip: !!el.querySelector('.vo-grip') };
});
await page.screenshot({ path: `${OUT}/d-dialog-window.png` });
const dgrip = page.locator('#popups .popup .vo-grip').first();
const dbox = await dgrip.boundingBox();
if (dbox) {
	await page.mouse.move(dbox.x + 8, dbox.y + 8);
	await page.mouse.down();
	await page.mouse.move(dbox.x + 160, dbox.y + 120, { steps: 12 });
	await page.mouse.up();
}
await page.waitForTimeout(400);
const dialog_after = await page.evaluate(() => {
	const el = document.querySelector('#popups .popup');
	const r = el.getBoundingClientRect();
	return { w: Math.round(r.width), h: Math.round(r.height) };
});
await page.screenshot({ path: `${OUT}/d-dialog-window-resized.png` });

// 4. reload: sizes must come back
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await page.waitForTimeout(900);
const after_reload = await page.evaluate(() => {
	const floating = document.querySelector('#floating_panels .block');
	return { floating: floating ? { w: Math.round(floating.getBoundingClientRect().width), h: Math.round(floating.getBoundingClientRect().height) } : null };
});
await page.click('#vo_plugins');
await page.waitForTimeout(700);
const dialog_reload = await page.evaluate(() => {
	const el = document.querySelector('#popups .popup');
	const r = el.getBoundingClientRect();
	return { w: Math.round(r.width), h: Math.round(r.height) };
});

console.log(JSON.stringify({ floating, resized, dialog_before, dialog_after, after_reload, dialog_reload, errors: errors.slice(0, 5) }, null, 1));
await b.close();
