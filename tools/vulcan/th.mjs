import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.evaluate(() => { window.VulcanApp.GUI.change_theme('light'); });
await p.waitForTimeout(700);
const out = await p.evaluate(() => {
  const q = (sel) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); return { filter: cs.filter, bg: cs.backgroundColor }; };
  return { header: q('#vo_header'), wrapper: q('.wrapper'), middle: q('.middle_area'), body: q('body'), status: q('#status_bar') };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
