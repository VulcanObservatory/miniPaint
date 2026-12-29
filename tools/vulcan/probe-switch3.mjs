import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1400);
await p.evaluate(() => { const m = window.VulcanApp.GUI.modules['image/resize']; (m.resize || m.open).call(m); });
await p.waitForTimeout(900);
const info = await p.evaluate(() => {
  const pop = document.querySelector('#popups .popup');
  const sw = pop ? pop.querySelector('.ss-root') : null;
  const cb = pop ? pop.querySelector('input[type=checkbox]') : null;
  const r = sw ? sw.getBoundingClientRect() : null;
  return { popup: !!pop, checkbox: !!cb, checked: cb ? cb.checked : null, switch: !!sw, rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null };
});
console.log('INFO', JSON.stringify(info));
if (info.rect) {
  await p.mouse.click(info.rect.x + info.rect.w / 2, info.rect.y + info.rect.h / 2);
  await p.waitForTimeout(450);
  const after = await p.evaluate(() => { const pop = document.querySelector('#popups .popup'); return { checked: pop.querySelector('input[type=checkbox]').checked, aria: pop.querySelector('.ss-switch').getAttribute('aria-checked') }; });
  console.log('AFTER', JSON.stringify(after));
  await p.screenshot({ path: '/downloads/minipaint-vulcan/switch-popup.png', clip: { x: Math.max(0, info.rect.x - 240), y: Math.max(0, info.rect.y - 160), width: 560, height: 280 } });
}
await p.screenshot({ path: '/downloads/minipaint-vulcan/bar-nologo.png', clip: { x: 0, y: 58, width: 900, height: 52 } });
await b.close();
