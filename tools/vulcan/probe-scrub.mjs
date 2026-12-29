import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const info = await p.evaluate(() => {
  const fields = [...document.querySelectorAll('.scrub')];
  const first = fields[0];
  const input = first ? first.querySelector('input') : null;
  const r = first ? first.getBoundingClientRect() : null;
  return { count: fields.length, rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null, id: input ? input.id : null, value: input ? input.value : null, min: input ? input.min : null, max: input ? input.max : null };
});
console.log('FIELDS', JSON.stringify(info));
if (info.rect) {
  const y = info.rect.y + info.rect.h / 2;
  await p.mouse.move(info.rect.x + 20, y);
  await p.mouse.down();
  await p.mouse.move(info.rect.x + 90, y, { steps: 10 });
  await p.waitForTimeout(120);
  const mid = await p.evaluate(() => { const f = document.querySelector('.scrub'); return { value: f.querySelector('input').value, ghost: f.querySelector('.scrub-ghost').textContent, ghostOn: f.querySelector('.scrub-ghost').hasAttribute('data-on'), fill: getComputedStyle(f.querySelector('.scrub-fill')).transform }; });
  console.log('MID', JSON.stringify(mid));
  await p.screenshot({ path: '/downloads/minipaint-vulcan/scrub-drag.png', clip: { x: Math.max(0, info.rect.x - 150), y: Math.max(0, info.rect.y - 60), width: 480, height: 140 } });
  await p.mouse.up();
  await p.waitForTimeout(250);
  const after = await p.evaluate(() => ({ value: document.querySelector('.scrub input').value, tool: window.VulcanApp.Tools.tool ? window.VulcanApp.Tools.tool.size : null }));
  console.log('AFTER', JSON.stringify(after));
  await p.screenshot({ path: '/downloads/minipaint-vulcan/scrub-after.png', clip: { x: 0, y: 58, width: 900, height: 52 } });
}
await b.close();
