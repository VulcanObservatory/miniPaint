import { chromium } from '@playwright/test';
const BASE = 'http://127.0.0.1:8899/';
const OUT = '/workspace/mp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

const errors = [];
async function open(viewport, mobile) {
	const context = await browser.newContext({ viewport, isMobile: !!mobile, hasTouch: !!mobile });
	const page = await context.newPage();
	page.on('pageerror', (e) => errors.push(String(e).slice(0, 140)));
	page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 140)); });
	await page.goto(BASE, { waitUntil: 'load' });
	await page.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
	await page.evaluate(async () => {
		const c = document.createElement('canvas'); c.width = 1000; c.height = 700;
		const x = c.getContext('2d');
		const g = x.createLinearGradient(0, 0, 1000, 700);
		g.addColorStop(0, '#ffb077'); g.addColorStop(0.5, '#ff4b1f'); g.addColorStop(1, '#1a0a04');
		x.fillStyle = g; x.fillRect(0, 0, 1000, 700);
		x.fillStyle = '#2fbf6b'; x.beginPath(); x.arc(700, 220, 120, 0, Math.PI * 2); x.fill();
		await window.miniPaint.open(c, { name: 'teste.png' });
	});
	await page.waitForTimeout(900);
	return { context, page };
}

// desktop: image resize dialog + effects browser + settings
{
	const { context, page } = await open({ width: 1280, height: 800 });
	await page.screenshot({ path: `${OUT}/d-main.png` });
	await page.evaluate(() => document.querySelector('#main_menu') && null);
	// open Image > Resize through the module the menu uses
	await page.locator('#main_menu .menu_bar > li > a').nth(4).click();
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${OUT}/d-menu-image.png` });
	await page.keyboard.press('Escape');
	await page.waitForTimeout(200);
	await page.evaluate(() => {
		// same call the menu makes, without depending on translated labels
		const mod = window.Layers && null;
	});
	await context.close();
}

// mobile portrait, main + tools sheet + panels sheet
{
	const { context, page } = await open({ width: 390, height: 844 }, true);
	await page.screenshot({ path: `${OUT}/m-main.png` });
	const zoom = await page.evaluate(() => window.AppConfig.ZOOM);
	await page.click('#vo_tools');
	await page.waitForTimeout(700);
	await page.screenshot({ path: `${OUT}/m-tools-sheet.png` });
	await page.click('#vo_tools');
	await page.waitForTimeout(500);
	await page.click('#vo_panels');
	await page.waitForTimeout(800);
	await page.screenshot({ path: `${OUT}/m-panels-sheet.png` });
	await page.click('#vo_tools').catch(() => {});
	await page.waitForTimeout(300);
	await page.click('#vo_plugins');
	await page.waitForTimeout(700);
	await page.screenshot({ path: `${OUT}/m-popup-plugins.png` });
	console.log(JSON.stringify({ zoom_after_open: zoom }));
	await context.close();
}

// mobile landscape
{
	const { context, page } = await open({ width: 844, height: 390 }, true);
	await page.screenshot({ path: `${OUT}/m-landscape.png` });
	await context.close();
}

console.log(JSON.stringify({ errors: errors.slice(0, 6) }));
await browser.close();
