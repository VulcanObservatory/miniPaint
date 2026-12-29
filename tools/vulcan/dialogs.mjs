import { chromium } from '@playwright/test';
const OUT = '/workspace/mp/shots';
const targets = [
	['file/new.new', 'new'],
	['image/resize.resize', 'resize'],
	['image/size.size', 'canvas-size'],
	['effects/browser.browser', 'effects'],
	['tools/settings.settings', 'settings'],
	['help/shortcuts.shortcuts', 'shortcuts'],
	['help/about.about', 'about'],
	['tools/plugins.plugins', 'plugins'],
	['layer/adjustment.posterize', 'posterize'],
	['image/adjust.levels', 'levels'],
];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

async function pass(label, viewport, mobile) {
	const ctx = await b.newContext({ viewport, isMobile: !!mobile, hasTouch: !!mobile });
	const p = await ctx.newPage();
	const errors = [];
	p.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
	await p.goto('http://127.0.0.1:8899/');
	await p.waitForFunction(() => window.miniPaint && window.VulcanApp, null, { timeout: 20000 });
	await p.evaluate(async () => {
		const c = document.createElement('canvas'); c.width = 1000; c.height = 700;
		const x = c.getContext('2d');
		x.fillStyle = '#ff4b1f'; x.fillRect(0, 0, 1000, 700);
		x.fillStyle = '#0b0a09'; x.fillRect(0, 420, 1000, 280);
		await window.miniPaint.open(c, { name: 'teste.png' });
	});
	await p.waitForTimeout(700);
	const results = [];
	for (const [target, name] of targets) {
		await p.evaluate((t) => {
			const [path, method] = t.split('.');
			const mod = window.VulcanApp.GUI.modules[path];
			if (mod && typeof mod[method] === 'function') mod[method]();
		}, target);
		await p.waitForTimeout(900);
		const info = await p.evaluate(() => {
			const el = document.querySelector('#popups .popup');
			if (!el) return { open: false };
			const r = el.getBoundingClientRect();
			const body = el.querySelector('.dialog_content');
			const buttons = el.querySelector('.buttons');
			const small = Array.from(el.querySelectorAll('button, input, select')).filter((n) => {
				const b = n.getBoundingClientRect();
				return b.width > 0 && (b.width < 40 || b.height < 28);
			}).length;
			return {
				open: true,
				w: Math.round(r.width), h: Math.round(r.height),
				overflow_x: el.scrollWidth - el.clientWidth,
				body_overflow: body ? body.scrollWidth - body.clientWidth : 0,
				buttons_visible: buttons ? Math.round(buttons.getBoundingClientRect().bottom) <= Math.round(r.bottom) + 1 : null,
				small_controls: small,
			};
		});
		await p.screenshot({ path: `${OUT}/${label}-${name}.png` });
		results.push({ name, ...info });
		await p.evaluate(() => {
			const cancel = document.querySelector('#popups .popup [data-id="popup_cancel"]');
			if (cancel) cancel.click();
		});
		await p.waitForTimeout(400);
	}
	await ctx.close();
	return results;
}

const desktop = await pass('rv-d', { width: 1280, height: 800 }, false);
const phone = await pass('rv-m', { width: 390, height: 844 }, true);
console.log(JSON.stringify({ desktop, phone }, null, 0));
await b.close();
