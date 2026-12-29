import { chromium } from '@playwright/test';
import fs from 'fs';

const BASE = 'http://127.0.0.1:8899/';
const OUT = '/workspace/mp/shots';

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
	executablePath: '/usr/bin/google-chrome',
	args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

async function run(name, viewport, opts = {}) {
	const context = await browser.newContext({
		viewport,
		deviceScaleFactor: 1,
		isMobile: opts.mobile || false,
		hasTouch: opts.mobile || false,
	});
	const page = await context.newPage();
	const errors = [];
	page.on('console', (msg) => {
		if (msg.type() === 'error') errors.push(msg.text().slice(0, 160));
	});
	page.on('pageerror', (err) => errors.push('pageerror: ' + String(err).slice(0, 160)));

	await page.goto(BASE, { waitUntil: 'load' });
	await page.waitForFunction(() => window.miniPaint && document.querySelector('#main_menu ul.menu_bar'), null, { timeout: 20000 });
	await page.waitForTimeout(700);

	if (!opts.empty) {
		await page.evaluate(async () => {
			const canvas = document.createElement('canvas');
			canvas.width = 1000;
			canvas.height = 700;
			const ctx = canvas.getContext('2d');
			const grad = ctx.createLinearGradient(0, 0, 1000, 700);
			grad.addColorStop(0, '#1a0a04');
			grad.addColorStop(0.55, '#ff4b1f');
			grad.addColorStop(1, '#ffb077');
			ctx.fillStyle = grad;
			ctx.fillRect(0, 0, 1000, 700);
			ctx.fillStyle = '#0b0a09';
			ctx.beginPath();
			ctx.moveTo(0, 700);
			ctx.lineTo(320, 300);
			ctx.lineTo(520, 520);
			ctx.lineTo(700, 220);
			ctx.lineTo(1000, 700);
			ctx.closePath();
			ctx.fill();
			ctx.fillStyle = '#2fbf6b';
			ctx.fillRect(60, 560, 160, 60);
			ctx.fillStyle = '#efeae2';
			ctx.font = 'bold 64px system-ui, sans-serif';
			ctx.fillText('VULCÃO', 60, 120);
			await window.miniPaint.open(canvas, { name: 'teste.png' });
		});
		await page.waitForTimeout(600);
	}

	if (opts.action) {
		await opts.action(page);
		await page.waitForTimeout(600);
	}

	const state = await page.evaluate(() => {
		const header = document.getElementById('vo_header');
		const wrapper = document.querySelector('.wrapper');
		const menu = document.querySelector('#main_menu ul.menu_bar');
		const mobile = document.querySelector('.mobile_menu');
		return {
			body_class: document.body.className,
			header_h: header ? Math.round(header.getBoundingClientRect().height) : null,
			menu_top: menu ? Math.round(menu.getBoundingClientRect().top) : null,
			mobile_menu_top: (mobile && getComputedStyle(mobile).display !== 'none') ? Math.round(mobile.getBoundingClientRect().top) : null,
			editor_top: wrapper ? Math.round(wrapper.getBoundingClientRect().top) : null,
			dialogs: document.querySelectorAll('#popups .popup').length,
		};
	});

	await page.screenshot({ path: `${OUT}/${name}.png` });
	console.log(JSON.stringify({ name, ...state, errors: errors.slice(0, 4) }));
	await context.close();
	return page;
}

// desktop, Vulcanic theme
await run('desktop-1280', { width: 1280, height: 800 });

// desktop, menus open (theme skin of the dropdowns)
await run('desktop-menu', { width: 1280, height: 800 }, {
	action: async (page) => {
		await page.locator('#main_menu .menu_bar a', { hasText: 'Ferramentas' }).first().click();
	},
});

// plugins dialog from the header button
await run('desktop-plugins', { width: 1280, height: 800 }, {
	action: async (page) => {
		await page.click('#vo_plugins');
	},
});

// end to end: run the palette plugin through the dialog
await run('desktop-plugin-run', { width: 1280, height: 800 }, {
	action: async (page) => {
		await page.click('#vo_plugins');
		await page.waitForSelector('.popup select', { timeout: 5000 });
		await page.selectOption('.popup select', { label: 'Paleta da imagem — vulcao-palette' });
		await page.click('.popup [data-id="popup_ok"]');
		await page.waitForTimeout(2500);
	},
});

// light theme via the header toggle
await run('desktop-light', { width: 1280, height: 800 }, {
	action: async (page) => {
		await page.click('#vo_theme');
	},
});

// phone
await run('mobile-390', { width: 390, height: 844 }, { mobile: true });

await browser.close();
console.log('done');
