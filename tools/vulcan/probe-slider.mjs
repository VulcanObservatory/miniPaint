import { chromium } from 'playwright';

const OUT = '/workspace/minipaint-vulcan/';
const W = 1440, H = 900;

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
await page.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

const info = await page.evaluate(() => {
	const inputs = [...document.querySelectorAll('input[type="range"]')];
	return {
		ranges: inputs.length,
		mounted: document.querySelectorAll('.elastic-slider').length,
		list: inputs.slice(0, 12).map((i) => ({
			id: i.id || null,
			cls: i.className,
			value: i.value,
			min: i.min,
			max: i.max,
			step: i.step,
			vis: i.offsetParent !== null
		}))
	};
});
console.log('RANGES', JSON.stringify(info, null, 1));

await page.screenshot({ path: OUT + 'slider-bar-vulcan.png', clip: { x: 0, y: 0, width: W, height: 200 } });

// pick a visible slider in the options bar and drive it with the real mouse
const target = await page.evaluate(() => {
	const s = [...document.querySelectorAll('.elastic-slider')].find((n) => n.isConnected && n.getBoundingClientRect().top < 140 && n.getBoundingClientRect().width > 80);
	if (!s) return null;
	const input = s.previousElementSibling;
	const r = s.querySelector('.elastic-slider__hit').getBoundingClientRect();
	return { rect: { x: r.x, y: r.y, w: r.width, h: r.height }, input: input ? { id: input.id, value: input.value, min: input.min, max: input.max } : null };
});
console.log('TARGET', JSON.stringify(target));

if (target) {
	const y = target.rect.y + target.rect.h / 2;
	await page.mouse.move(target.rect.x + target.rect.w * 0.2, y);
	await page.waitForTimeout(200);
	await page.screenshot({ path: OUT + 'slider-hover-vulcan.png', clip: { x: 0, y: 0, width: W, height: 200 } });
	await page.mouse.down();
	await page.mouse.move(target.rect.x + target.rect.w * 0.55, y, { steps: 12 });
	await page.waitForTimeout(90);
	await page.screenshot({ path: OUT + 'slider-drag-vulcan.png', clip: { x: 0, y: 0, width: W, height: 200 } });
	await page.mouse.move(target.rect.x + target.rect.w * 0.82, y, { steps: 12 });
	await page.mouse.move(target.rect.x + target.rect.w * 1.08, y, { steps: 8 });
	await page.waitForTimeout(60);
	await page.screenshot({ path: OUT + 'slider-stretch-vulcan.png', clip: { x: 0, y: 0, width: W, height: 200 } });
	await page.mouse.up();
	await page.waitForTimeout(400);
	await page.screenshot({ path: OUT + 'slider-release-vulcan.png', clip: { x: 0, y: 0, width: W, height: 200 } });

	const after = await page.evaluate((sel) => {
		const s = [...document.querySelectorAll('.elastic-slider')].find((n) => n.getBoundingClientRect().top < 140 && n.getBoundingClientRect().width > 80);
		const input = s.previousElementSibling;
		const tool = window.VulcanApp.Config.TOOL || null;
		return {
			input_value: input.value,
			aria: s.querySelector('.elastic-slider__hit').getAttribute('aria-valuenow'),
			tool,
			size: window.VulcanApp.Tools && window.VulcanApp.Tools.tool ? window.VulcanApp.Tools.tool.size : null,
			params: (() => { try { return JSON.stringify(window.VulcanApp.Config.TOOL).slice(0, 200); } catch (e) { return null; } })()
		};
	}, null);
	console.log('AFTER', JSON.stringify(after));
}

console.log('CONSOLE_ERRORS', logs.length, JSON.stringify(logs.slice(0, 5)));
await browser.close();
