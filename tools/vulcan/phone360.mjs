import { chromium } from '@playwright/test';
const OUT = '/workspace/mp/shots';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
await p.goto('http://127.0.0.1:8899/');
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.evaluate(async () => {
	const c = document.createElement('canvas'); c.width = 1000; c.height = 700;
	const x = c.getContext('2d');
	const g = x.createLinearGradient(0, 0, 1000, 700);
	g.addColorStop(0, '#ffb077'); g.addColorStop(0.5, '#ff4b1f'); g.addColorStop(1, '#1a0a04');
	x.fillStyle = g; x.fillRect(0, 0, 1000, 700);
	x.fillStyle = '#2fbf6b'; x.beginPath(); x.arc(700, 220, 120, 0, Math.PI * 2); x.fill();
	await window.miniPaint.open(c, { name: 'teste.png' });
});
await p.waitForTimeout(1200);
await p.screenshot({ path: `${OUT}/p360-main.png` });
await p.click('.vo-family[data-family="Pintar"]');
await p.waitForTimeout(900);
await p.screenshot({ path: `${OUT}/p360-family.png` });
await p.click('.vo-family-all');
await p.waitForTimeout(300);
await p.click('.vo-tab:nth-child(4)');
await p.waitForTimeout(800);
await p.screenshot({ path: `${OUT}/p360-topmenu.png` });
const state = await p.evaluate(() => ({
	topdock: !!document.getElementById('vo_topdock'),
	bottomdock: !!document.getElementById('vo_bottomdock'),
	tabs: document.querySelectorAll('.vo-tab').length,
	families: document.querySelectorAll('.vo-family').length,
	zoom: window.AppConfig.ZOOM,
}));
console.log(JSON.stringify({ state, errors: errors.slice(0, 5) }));
await b.close();
