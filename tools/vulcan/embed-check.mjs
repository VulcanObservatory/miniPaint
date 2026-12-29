import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
await p.goto('http://127.0.0.1:8898/embed.html', { waitUntil: 'load' });
await p.waitForTimeout(3500);
const frame = p.frames().find((f) => f.url().includes('/app/index.html'));
const state = await frame.evaluate(() => ({
	body: document.body.className,
	header_shown: !!document.getElementById('vo_header') && getComputedStyle(document.getElementById('vo_header')).display !== 'none',
	header_h: parseInt(getComputedStyle(document.body).getPropertyValue('--vo-header-h'), 10),
	editor_top: Math.round(document.querySelector('.wrapper').getBoundingClientRect().top),
}));
await p.screenshot({ path: '/workspace/mp/shots/embed-with-site-header.png' });
console.log(JSON.stringify({ state, errors }));
await b.close();
