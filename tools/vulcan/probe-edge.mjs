import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.VulcanApp && window.VulcanApp.GUI, null, { timeout: 20000 });
await p.waitForTimeout(1500);
const out = await p.evaluate(() => {
  const pick = (el) => { if (!el) return null; const c = getComputedStyle(el); return { sel: el.tagName.toLowerCase() + '.' + (el.className || '').toString().slice(0, 26), bg: c.backgroundColor, br: c.borderRight, radius: c.borderRadius, shadow: c.boxShadow.slice(0, 60) }; };
  const at = [876, 878, 880, 882, 886].map((x) => ({ x, el: pick(document.elementFromPoint(x, 30)) }));
  const bar = document.querySelector('.main_menu > ul.menu_bar');
  return { at, menu: pick(document.querySelector('.main_menu')), bar: pick(bar), header: pick(document.getElementById('vo_header')) };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
