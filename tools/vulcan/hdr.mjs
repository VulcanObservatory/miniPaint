import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.evaluate(() => { window.VulcanApp.GUI.change_theme('light'); });
await p.waitForTimeout(600);
const out = await p.evaluate(() => {
  const el = document.elementFromPoint(400, 25);
  const hdr = document.getElementById('vo_header');
  const cs = hdr ? getComputedStyle(hdr) : null;
  return {
    atTop: el ? el.tagName + '.' + el.className : null,
    headerExists: !!hdr,
    headerDisplay: cs ? cs.display : null,
    headerFilter: cs ? cs.filter : null,
    headerRect: hdr ? JSON.stringify(hdr.getBoundingClientRect()) : null,
  };
});
console.log(JSON.stringify(out));
await b.close();
