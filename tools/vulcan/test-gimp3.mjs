import { chromium } from '@playwright/test';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const ctx = await chromium.launchPersistentContext('/tmp/pw-profile', { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], viewport: { width: 1280, height: 800 } });
const p = ctx.pages()[0] || await ctx.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
log('loaded');
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
log('app ready');
await p.evaluate(() => window.VulcanPython.python());
await p.waitForTimeout(300);
log('panel open, toggle exists:', await p.evaluate(() => !!document.querySelector('.vo-python-gimp-toggle')));
await p.evaluate(() => { const t = document.querySelector('.vo-python-gimp-toggle'); t.checked = true; t.dispatchEvent(new Event('change')); });
log('gimp mode on, code head:', (await p.evaluate(() => document.querySelector('.vo-python-code').value)).slice(0, 40));
await p.click('.vo-python-run');
log('run clicked');
for (let i = 0; i < 40; i++) {
	await p.waitForTimeout(1000);
	const s = await p.evaluate(() => (document.querySelector('.vo-python-status') || {}).textContent || '');
	if (i % 5 === 0) log('status', s);
	if (s.indexOf('Pronto.') === 0 || s.indexOf('Erro') === 0) { log('final', s); break; }
}
log('out box', (await p.evaluate(() => (document.querySelector('.vo-python-out') || {}).textContent || '')).slice(0, 300));
await ctx.close();
