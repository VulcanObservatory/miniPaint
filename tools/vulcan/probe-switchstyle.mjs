import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(2500);
await p.evaluate(() => window.VulcanApp.GUI.modules['image/resize'].resize());
await p.waitForTimeout(800);
const out = await p.evaluate(() => {
  const pick = (el) => {
    if (!el) return null;
    const c = getComputedStyle(el);
    return {
      tag: el.tagName.toLowerCase(), cls: el.className && el.className.toString().slice(0, 40),
      border: c.border, outline: c.outline, boxShadow: c.boxShadow, background: c.backgroundColor,
      borderRadius: c.borderRadius, w: c.width, h: c.height,
    };
  };
  const track = document.querySelector('.ss-track');
  const sw = document.querySelector('.ss-switch');
  const root = document.querySelector('.ss-root');
  const radios = [...document.querySelectorAll('.popup input[type=radio]')].map(pick);
  return { root: pick(root), sw: pick(sw), track: pick(track), radios };
});
console.log(JSON.stringify(out, null, 1));
const dlg = await p.$('.popup');
if (dlg) {
  const box = await dlg.boundingBox();
  await p.screenshot({ path: '/downloads/minipaint-vulcan/dialog-now.png', clip: { x: box.x, y: box.y, width: Math.min(box.width, 380), height: Math.min(box.height, 260) } });
}
await b.close();
