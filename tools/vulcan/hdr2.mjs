import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.evaluate(() => { window.VulcanApp.GUI.change_theme('light'); });
await p.waitForTimeout(500);
const info = await p.evaluate(() => {
  const hdr = document.getElementById('vo_header');
  const cs = getComputedStyle(hdr);
  const parentChain = [];
  let el = hdr.parentElement;
  while (el && el !== document.documentElement) {
    const c = getComputedStyle(el);
    parentChain.push({ tag: el.tagName, cls: el.className, filter: c.filter, bg: c.backgroundColor });
    el = el.parentElement;
  }
  const kids = [...hdr.children].map((k) => ({ tag: k.tagName, cls: k.className, filter: getComputedStyle(k).filter, bg: getComputedStyle(k).backgroundColor }));
  return { hdr: { bg: cs.backgroundColor, filter: cs.filter, position: cs.position }, parentChain, kids };
});
console.log(JSON.stringify(info, null, 1));
await b.close();
