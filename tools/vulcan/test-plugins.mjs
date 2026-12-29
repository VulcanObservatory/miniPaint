import { chromium } from '@playwright/test';
import fs from 'fs';

const BASE = 'http://127.0.0.1:8899/';
const OUT = '/workspace/mp/shots';

const browser = await chromium.launch({
	executablePath: '/usr/bin/google-chrome',
	args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 160)); });
page.on('pageerror', (err) => errors.push('pageerror: ' + String(err).slice(0, 160)));

await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await page.waitForTimeout(600);

await page.evaluate(async () => {
	const canvas = document.createElement('canvas');
	canvas.width = 900;
	canvas.height = 900;
	const ctx = canvas.getContext('2d');
	const grad = ctx.createLinearGradient(0, 0, 900, 900);
	grad.addColorStop(0, '#0b0a09');
	grad.addColorStop(1, '#ff4b1f');
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 900, 900);
	ctx.fillStyle = '#2fbf6b';
	ctx.fillRect(120, 600, 240, 160);
	await window.miniPaint.open(canvas, { name: 'teste.png' });
});
await page.waitForTimeout(500);

const layer_count = async () => page.evaluate(() => window.Layers.get_sorted_layers().length);
const last_layer = async () => page.evaluate(() => {
	const layers = window.Layers.get_sorted_layers();
	return layers[layers.length - 1].name;
});

async function run_plugin(label, extra_ok = 1) {
	await page.click('#vo_plugins');
	await page.waitForSelector('#popups .popup select');
	await page.selectOption('#popups .popup select', { label });
	await page.click('#popups .popup [data-id="popup_ok"]');
	await page.waitForTimeout(400);
	for (let i = 0; i < extra_ok; i++) {
		const ok = await page.$('#popups .popup [data-id="popup_ok"]');
		if (!ok) break;
		await ok.click();
		await page.waitForTimeout(1200);
	}
}

const result = {};

// 1. watermark plugin -> new layer
let before = await layer_count();
await run_plugin('Marca do Observatório — vulcao-mark');
await page.waitForTimeout(1200);
result.watermark = { before, after: await layer_count(), last: await last_layer() };

// 2. pixel art plugin -> new layer
before = await layer_count();
await run_plugin('Pixel art — vulcao-pixel');
await page.waitForTimeout(1500);
result.pixel = { before, after: await layer_count(), last: await last_layer() };

// 3. palette plugin -> swatches dialog
await page.click('#vo_plugins');
await page.waitForSelector('#popups .popup select');
await page.selectOption('#popups .popup select', { label: 'Paleta da imagem — vulcao-palette' });
await page.click('#popups .popup [data-id="popup_ok"]');
await page.waitForTimeout(400);
await page.click('#popups .popup [data-id="popup_ok"]');
await page.waitForTimeout(1800);
result.palette = {
	chips: await page.evaluate(() => document.querySelectorAll('.vo-swatches span').length),
	swatches: await page.evaluate(() => (window.AppConfig ? window.AppConfig.swatches.default.slice(0, 4) : null)),
};
await page.screenshot({ path: `${OUT}/desktop-palette-result.png` });
await page.click('#popups .popup [data-id="popup_ok"]').catch(() => {});
await page.waitForTimeout(300);

// 4. export preset -> download
await page.click('#vo_plugins');
await page.waitForSelector('#popups .popup select');
await page.selectOption('#popups .popup select', { label: 'Exportar para o Vulcão — vulcao-export' });
await page.click('#popups .popup [data-id="popup_ok"]');
await page.waitForTimeout(400);
const download_promise = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
await page.click('#popups .popup [data-id="popup_ok"]');
const download = await download_promise;
if (download) {
	const path = `${OUT}/${download.suggestedFilename()}`;
	await download.saveAs(path);
	result.export = { filename: download.suggestedFilename(), bytes: fs.statSync(path).size };
}
else {
	result.export = { filename: null };
}

result.errors = errors.slice(0, 6);
console.log(JSON.stringify(result, null, 2));
await browser.close();
