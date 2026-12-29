import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const theme of ['vulcan', 'light']) {
	const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
	await p.evaluate((t) => { window.VulcanApp.GUI.change_theme(t); }, theme);
	await p.waitForTimeout(400);
	await p.evaluate(() => { window.VulcanApp.GUI.modules['assets/browser'].assets(); });
	await p.waitForTimeout(1200);
	await p.fill('.vo-assets-search', 'gato');
	await p.waitForFunction(() => /resultados/.test(document.querySelector('.vo-assets-status').textContent), { timeout: 60000 });
	await p.waitForTimeout(900);
	await p.evaluate(() => { const c = document.querySelector('.vo-assets-free'); if (c) { c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); } });
	await p.waitForTimeout(1200);
	const box = await p.evaluate(() => { const el = document.querySelector('.vo-assets'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; });
	console.log(theme, JSON.stringify(box));
	if (box) {
		await p.screenshot({
			path: `/downloads/minipaint-vulcan/assets-head-${theme}.png`,
			clip: { x: Math.max(0, box.x - 6), y: Math.max(0, box.y - 6), width: Math.min(1440 - Math.max(0, box.x - 6), box.w + 12), height: 250 }
		});
	}
	await p.screenshot({ path: `/downloads/minipaint-vulcan/assets-full-${theme}.png` });
	await p.close();
}
await b.close();
