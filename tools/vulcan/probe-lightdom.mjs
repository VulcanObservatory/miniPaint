import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.VulcanApp && window.VulcanApp.GUI, null, { timeout: 20000 });
await p.waitForTimeout(1000);
await p.evaluate(() => window.VulcanApp.GUI.change_theme('light'));
await p.waitForTimeout(600);
const out = await p.evaluate(() => {
  const w = document.querySelector('.wrapper');
  const pop = document.getElementById('popups');
  const chain = (el) => { const a = []; while (el && el !== document.documentElement) { a.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '')); el = el.parentElement; } return a.slice(0, 8); };
  return {
    body: document.body.className,
    wrapper_filter: w ? getComputedStyle(w).filter : 'no wrapper',
    popups_chain: chain(pop),
    popups_filter: pop ? getComputedStyle(pop).filter : 'no popups',
    popups_parent_is_wrapper: pop ? !!pop.closest('.wrapper') : null,
  };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
