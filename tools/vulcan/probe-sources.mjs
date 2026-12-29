import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
await page.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await page.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await page.waitForTimeout(1000);

const out = await page.evaluate(async () => {
	const mod = window.VulcanApp.GUI.modules['assets/browser'];
	const instance = (typeof mod.search === 'function') ? mod : new (mod.default)();
	const keys = ['iconify', 'openmoji', 'openverse', 'commons', 'artic', 'cleveland', 'nasa', 'met'];
	const report = {};
	// the sources live in module scope, so probe them through the panel itself
	instance.build();
	for (const key of keys) {
		instance.active = key;
		try {
			await instance.search('cat');
			report[key] = { count: instance.items.length, sample: instance.items.slice(0, 2).map((i) => ({ t: i.title, l: i.license, s: i.source })) };
		}
		catch (e) {
			report[key] = { error: String(e).slice(0, 120) };
		}
	}
	instance.close();
	return report;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
