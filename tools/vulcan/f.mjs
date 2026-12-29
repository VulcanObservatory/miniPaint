import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.evaluate(() => { window.VulcanApp.GUI.change_theme('light'); });
await p.waitForTimeout(600);
await p.screenshot({ path: '/downloads/minipaint-vulcan/light3-check.png' });
console.log(JSON.stringify(await p.evaluate(() => {
  const cs = getComputedStyle(document.body);
  return { cls: document.body.className, filter: cs.filter, bg: cs.backgroundColor, height: cs.height };
})));
await b.close();
