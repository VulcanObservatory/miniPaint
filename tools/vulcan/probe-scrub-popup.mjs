import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
// open a filter dialog with numeric parameters
const opened = await p.evaluate(() => {
  const mods = window.VulcanApp.GUI.modules;
  const key = Object.keys(mods).find(k => /effects\/(blur|sharpen|vignette|noise)\.js/.test(k));
  if (key) mods[key].open ? mods[key].open() : null;
  return key || null;
});
await p.waitForTimeout(1200);
const info = await p.evaluate(() => {
  const popup = document.querySelector('#popups .popup');
  const fields = popup ? [...popup.querySelectorAll('.scrub')] : [];
  const nums = popup ? [...popup.querySelectorAll('input[type=number]')] : [];
  const r = fields[0] ? fields[0].getBoundingClientRect() : null;
  return { module: null, popup: !!popup, nums: nums.length, scrubs: fields.length, rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null, value: fields[0] ? fields[0].querySelector('input').value : null };
});
console.log('POPUP', JSON.stringify(opened), JSON.stringify(info));
if (info.rect) {
  const y = info.rect.y + info.rect.h / 2;
  await p.mouse.move(info.rect.x + 10, y);
  await p.mouse.down();
  await p.mouse.move(info.rect.x + 50, y, { steps: 8 });
  await p.waitForTimeout(100);
  const mid = await p.evaluate(() => { const f = document.querySelector('#popups .popup .scrub'); return { v: f.querySelector('input').value, ghost: f.querySelector('.scrub-ghost').textContent }; });
  await p.mouse.up();
  console.log('MID', JSON.stringify(mid));
  await p.screenshot({ path: '/downloads/minipaint-vulcan/scrub-popup.png', clip: { x: Math.max(0, info.rect.x - 140), y: Math.max(0, info.rect.y - 90), width: 460, height: 200 } });
}
await b.close();
