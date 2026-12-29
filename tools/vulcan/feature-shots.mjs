import { chromium } from '@playwright/test';

const BASE = 'http://127.0.0.1:8899/';
const OUT = '/workspace/mp/shots';

const browser = await chromium.launch({
	executablePath: '/usr/bin/google-chrome',
	args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (err) => errors.push(String(err).slice(0, 200)));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 160)); });

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await page.waitForTimeout(500);

await page.evaluate(async () => {
	const canvas = document.createElement('canvas');
	canvas.width = 760;
	canvas.height = 520;
	const ctx = canvas.getContext('2d');
	const grad = ctx.createLinearGradient(0, 0, 760, 520);
	grad.addColorStop(0, '#ffb077');
	grad.addColorStop(0.5, '#ff4b1f');
	grad.addColorStop(1, '#1a0a04');
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 760, 520);
	ctx.fillStyle = '#2fbf6b';
	ctx.beginPath();
	ctx.arc(560, 150, 90, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = '#0b0a09';
	ctx.beginPath();
	ctx.moveTo(0, 520); ctx.lineTo(240, 240); ctx.lineTo(400, 420); ctx.lineTo(520, 260); ctx.lineTo(760, 520);
	ctx.closePath(); ctx.fill();
	await window.miniPaint.open(canvas, { name: 'teste.png' });
});
await page.waitForTimeout(400);

async function run_plugin(label, extra = 1) {
	await page.click('#vo_plugins');
	await page.waitForSelector('#popups .popup select');
	await page.selectOption('#popups .popup select', { label });
	await page.click('#popups .popup [data-id="popup_ok"]');
	await page.waitForTimeout(300);
	for (let i = 0; i < extra; i++) {
		const ok = await page.$('#popups .popup [data-id="popup_ok"]');
		if (!ok) break;
		await ok.click();
		await page.waitForTimeout(1500);
	}
}

// watermark
await run_plugin('Marca do Observatório — vulcao-mark');
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/feature-watermark.png` });

// pixel art with default settings
await run_plugin('Pixel art — vulcao-pixel');
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/feature-pixel.png` });

const layers = await page.evaluate(() => window.Layers.get_sorted_layers().map((layer) => layer.name));
console.log(JSON.stringify({ layers, errors: errors.slice(0, 5) }));
await browser.close();
