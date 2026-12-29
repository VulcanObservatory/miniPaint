import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.VulcanApp && window.VulcanApp.GUI, null, { timeout: 20000 });
await p.waitForTimeout(1600);
// the right end of the menu strip, where it used to stop with a straight cut
const geo = await p.evaluate(() => {
  const bar = document.querySelector('.main_menu > ul.menu_bar');
  const r = bar.getBoundingClientRect();
  const c = getComputedStyle(bar);
  return { x: r.x, y: r.y, w: r.width, h: r.height, radius: c.borderRadius };
});
await p.screenshot({ path: '/downloads/minipaint-vulcan/corner-dark.png', clip: { x: Math.max(0, geo.x + geo.w - 260), y: geo.y, width: Math.min(260, 1440 - (geo.x + geo.w - 260)), height: geo.h + 6 } });
await p.evaluate(() => window.VulcanApp.GUI.change_theme('light'));
await p.waitForTimeout(700);
await p.screenshot({ path: '/downloads/minipaint-vulcan/corner-light.png', clip: { x: Math.max(0, geo.x + geo.w - 260), y: geo.y, width: Math.min(260, 1440 - (geo.x + geo.w - 260)), height: geo.h + 6 } });
console.log(JSON.stringify(geo));
await b.close();
