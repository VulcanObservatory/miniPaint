import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1400);
// find an effect that has a boolean parameter
const opened = await p.evaluate(async () => {
  const m = window.VulcanApp.GUI.modules['effects/black_and_white.js'];
  if (!m) return 'missing';
  m.open();
  await new Promise(r => setTimeout(r, 500));
  return document.querySelector('#popups .popup td.checkbox input[type=checkbox]') ? 'black_and_white' : 'no-checkbox';
});
await p.waitForTimeout(600);
const info = await p.evaluate(() => {
  const cb = document.querySelector('#popups .popup td.checkbox input[type=checkbox]');
  const sw = document.querySelector('#popups .popup .ss-root');
  const r = sw ? sw.getBoundingClientRect() : null;
  return { checkbox: !!cb, checked: cb ? cb.checked : null, switch: !!sw, rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null };
});
console.log('OPENED', JSON.stringify(opened), JSON.stringify(info));
if (info.rect) {
  await p.mouse.click(info.rect.x + info.rect.w / 2, info.rect.y + info.rect.h / 2);
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => {
    const cb = document.querySelector('#popups .popup td.checkbox input[type=checkbox]');
    return { checked: cb.checked, aria: document.querySelector('#popups .popup .ss-switch').getAttribute('aria-checked') };
  });
  console.log('AFTER_CLICK', JSON.stringify(after));
  await p.screenshot({ path: '/downloads/minipaint-vulcan/switch-popup.png', clip: { x: Math.max(0, info.rect.x - 220), y: Math.max(0, info.rect.y - 120), width: 520, height: 240 } });
}
await b.close();
