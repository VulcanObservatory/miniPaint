import { chromium } from '@playwright/test';

const OUT = '/workspace/mp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });

async function run(label, viewport, mobile) {
	const context = await browser.newContext({ viewport, hasTouch: !!mobile, isMobile: !!mobile });
	const page = await context.newPage();
	const errors = [];
	page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
	page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 160)));
	await page.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
	await page.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
	await page.waitForTimeout(1200);

	await page.evaluate(async () => {
		const cv = document.createElement('canvas');
		cv.width = 1080; cv.height = 1350;
		const ctx = cv.getContext('2d');
		const g = ctx.createLinearGradient(0, 0, 1080, 1350);
		g.addColorStop(0, '#ff4b1f'); g.addColorStop(1, '#0b0a09');
		ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1350);
		await window.miniPaint.open(cv, { name: 'post.png' });
	});
	await page.waitForTimeout(1200);

	const before = await page.evaluate(() => window.Layers.get_sorted_layers().length);

	await page.evaluate(() => window.VulcanApp.GUI.modules['assets/browser'].assets());
	await page.waitForTimeout(400);
	await page.fill('.vo-assets-search', 'gato');
	await page.waitForTimeout(4500);

	const state = await page.evaluate(() => {
		const cards = Array.from(document.querySelectorAll('.vo-asset'));
		return {
			count: cards.length,
			status: (document.querySelector('.vo-assets-status') || {}).textContent,
			licenses: cards.slice(0, 6).map((c) => (c.querySelector('.vo-asset-license') || {}).textContent),
			broken: cards.filter((c) => { const img = c.querySelector('img'); return !img || !img.complete || img.naturalWidth === 0; }).length,
		};
	});
	await page.screenshot({ path: `${OUT}/assets-${label}-search.png` });

	let inserted = null;
	if (state.count > 0) {
		await page.click('.vo-asset');
		await page.waitForTimeout(2500);
		inserted = await page.evaluate(() => ({ layers: window.Layers.get_sorted_layers().length, open: !!document.querySelector('.vo-assets.vo-open') }));
		await page.screenshot({ path: `${OUT}/assets-${label}-inserted.png` });
	}
	console.log(JSON.stringify({ label, before, state, inserted, errors }));
	await context.close();
}

await run('desktop', { width: 1280, height: 800 }, false);
await run('phone', { width: 390, height: 844 }, true);
await browser.close();
