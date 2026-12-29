import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
await p.goto('http://127.0.0.1:8899/');
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.evaluate(async () => {
	const c = document.createElement('canvas'); c.width = 800; c.height = 600;
	const x = c.getContext('2d');
	const g = x.createLinearGradient(0, 0, 800, 600);
	g.addColorStop(0, '#ffb077'); g.addColorStop(0.5, '#ff4b1f'); g.addColorStop(1, '#1a0a04');
	x.fillStyle = g; x.fillRect(0, 0, 800, 600);
	x.fillStyle = '#2fbf6b'; x.beginPath(); x.arc(560, 200, 110, 0, Math.PI * 2); x.fill();
	await window.miniPaint.open(c, { name: 'teste.png' });
});
await p.waitForTimeout(500);

async function add_adjustment(parent_label_re, item_label) {
	await p.locator('#main_menu .menu_bar > li > a', { hasText: /^Camada$|^Layer$/ }).first().click();
	await p.waitForTimeout(250);
	const parent = p.locator('#main_menu .menu_dropdown a', { hasText: parent_label_re }).first();
	await parent.click();
	await p.waitForTimeout(250);
	const item = p.locator('#main_menu .menu_dropdown a', { hasText: new RegExp('^' + item_label + '$') }).first();
	await item.click();
	await p.waitForTimeout(900);
	const ok = await p.$('#popups .popup [data-id="popup_ok"]');
	if (ok) await ok.click();
	await p.waitForTimeout(700);
}

await add_adjustment(/Ajuste|Adjustment/, 'Posterize');
await p.screenshot({ path: '/workspace/mp/shots/feature-posterize.png' });
const layers = await p.evaluate(() => window.Layers.get_sorted_layers().map((l) => ({ name: l.name, type: l.type, kind: l.data && l.data.kind })));
console.log(JSON.stringify({ layers, errors }));
await b.close();
