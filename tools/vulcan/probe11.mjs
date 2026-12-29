import { chromium } from '@playwright/test';
import fs from 'fs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await c.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'load' });
await p.waitForFunction(() => window.miniPaint && window.Layers, null, { timeout: 20000 });
await p.waitForTimeout(1200);
await p.evaluate(() => {
	const mk = (css, top) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:' + top + 'px;width:390px;height:50px;z-index:99999;' + css; document.body.appendChild(d); };
	mk('background-image:linear-gradient(90deg,#ff0000,#0000ff);', 120);
	mk('background-color:#080706;background-image:radial-gradient(#ffffff 1px, transparent 1px);background-size:12px 12px;', 180);
	mk('background-color:#080706;background-image:url(images/icons/grid.png);background-size:12px 12px;', 240);
});
await p.waitForTimeout(300);
for (const [name, top] of [['red', 130], ['dots', 190], ['grid', 250]]) {
	const buf = await p.screenshot({ clip: { x: 0, y: top, width: 60, height: 30 } });
	fs.writeFileSync('/tmp/p11-' + name + '.png', buf);
}
console.log('done');
await b.close();
