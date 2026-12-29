import { chromium } from '@playwright/test';
const ctx = await chromium.launchPersistentContext('/tmp/pw-profile', {
	executablePath: '/usr/bin/google-chrome',
	args: ['--no-sandbox'],
	viewport: { width: 1280, height: 800 },
});
const p = ctx.pages()[0] || await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(800);
await p.evaluate(async () => {
	const cv = document.createElement('canvas');
	cv.width = 200; cv.height = 120;
	const c2 = cv.getContext('2d');
	c2.fillStyle = '#804020'; c2.fillRect(0, 0, 200, 120);
	await window.miniPaint.open(cv, { name: 't.png' });
});
await p.waitForTimeout(600);
await p.evaluate(() => window.VulcanApp.GUI.modules['tools/python'].python());
await p.waitForTimeout(300);
await p.check('.vo-python-gimp-toggle');
await p.waitForTimeout(200);
await p.click('.vo-python-run');
const trace = [];
for (let i = 0; i < 45; i++) {
	await p.waitForTimeout(1000);
	const s = await p.evaluate(() => ({
		status: (document.querySelector('.vo-python-status') || {}).textContent || '',
		out: ((document.querySelector('.vo-python-out') || {}).textContent || '').slice(0, 200),
	}));
	trace.push(i + ':' + s.status);
	if (s.status.indexOf('Pronto.') === 0 || s.status.indexOf('Erro') === 0) {
		trace.push('OUT=' + s.out);
		break;
	}
}
const layers = await p.evaluate(() => window.Layers.get_sorted_layers().length);
console.log(JSON.stringify({ trace, layers, errors }));
await ctx.close();
