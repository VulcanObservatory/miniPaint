import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.evaluate(() => { window.VulcanApp.GUI.change_theme('light'); });
await p.waitForTimeout(700);
const out = await p.evaluate(() => {
  const menu = document.querySelector('.main_menu');
  const link = document.querySelector('.main_menu > ul.menu_bar > li > a');
  const bar = document.querySelector('.main_menu > ul.menu_bar');
  const chain = [];
  let el = menu.parentElement;
  while (el && el !== document.documentElement) { chain.push(el.tagName + '.' + (el.className || '')); el = el.parentElement; }
  const cs = (n) => n ? getComputedStyle(n) : null;
  return {
    inWrapper: !!menu.closest('.wrapper'),
    parentChain: chain,
    barBg: cs(bar).backgroundColor,
    barFilter: cs(bar).filter,
    linkColor: cs(link).color,
    linkOpacity: cs(link).opacity,
    linkVisibility: cs(link).visibility,
    menuFilter: cs(menu).filter,
    wrapperFilter: cs(document.querySelector('.wrapper')).filter,
    menuRect: JSON.stringify(menu.getBoundingClientRect()),
    linkRect: JSON.stringify(link.getBoundingClientRect()),
  };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
