import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1400);
const keys = await p.evaluate(() => Object.keys(window.VulcanApp.GUI.modules).filter(k => /black_and_white|grains|scribble|resize|save/.test(k)));
console.log('KEYS', JSON.stringify(keys));
const res = await p.evaluate(async () => {
  const mods = window.VulcanApp.GUI.modules;
  const k = Object.keys(mods).find(x => /black_and_white/.test(x));
  if (!k) return 'no-key';
  const m = mods[k];
  const fn = typeof m === 'function' ? m : (m && (m.open || m.black_and_white || m.start));
  if (typeof fn !== 'function') return 'no-fn:' + Object.keys(m || {}).join(',');
  fn.call(m);
  await new Promise(r => setTimeout(r, 600));
  return document.querySelector('#popups .popup td.checkbox input[type=checkbox]') ? 'ok' : 'no-checkbox';
});
await p.waitForTimeout(400);
const info = await p.evaluate(() => {
  const sw = document.querySelector('#popups .popup .ss-root');
  const cb = document.querySelector('#popups .popup td.checkbox input[type=checkbox]');
  const r = sw ? sw.getBoundingClientRect() : null;
  return { res: null, checkbox: !!cb, switch: !!sw, rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null, checked: cb ? cb.checked : null };
});
console.log('RES', JSON.stringify(res), JSON.stringify(info));
if (info.rect) {
  await p.mouse.click(info.rect.x + info.rect.w / 2, info.rect.y + info.rect.h / 2);
  await p.waitForTimeout(450);
  const after = await p.evaluate(() => ({ checked: document.querySelector('#popups .popup td.checkbox input[type=checkbox]').checked, aria: document.querySelector('#popups .popup .ss-switch').getAttribute('aria-checked') }));
  console.log('AFTER', JSON.stringify(after));
  await p.screenshot({ path: '/downloads/minipaint-vulcan/switch-popup.png', clip: { x: Math.max(0, info.rect.x - 200), y: Math.max(0, info.rect.y - 140), width: 520, height: 260 } });
}
await b.close();
