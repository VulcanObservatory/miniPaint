import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.VulcanApp && window.VulcanApp.GUI, null, { timeout: 20000 });
await p.waitForTimeout(1500);
const toasts = () => p.evaluate(() => [...document.querySelectorAll('.alertify .ajs-message, .alertify-notifier .ajs-message')].map((e) => e.textContent.trim()));
const size = () => p.evaluate(() => [window.VulcanApp.Config.WIDTH, window.VulcanApp.Config.HEIGHT]);

// 1) the dialog: ring proof + untouched Ok
await p.evaluate(() => window.VulcanApp.GUI.modules['image/resize'].resize());
await p.waitForTimeout(700);
const dlg = await p.$('#popups .popup');
const dbox = await dlg.boundingBox();
await p.screenshot({ path: '/downloads/minipaint-vulcan/rings3-dark.png', clip: { x: dbox.x - 4, y: dbox.y - 4, width: Math.min(dbox.width + 8, 420), height: Math.min(dbox.height + 8, 300) } });
const values = await p.evaluate(() => ['pop_data_width', 'pop_data_height'].map((id) => { const e = document.getElementById(id); return e ? e.value : null; }));
const before = await size();
await p.click('#popups .popup .buttons .button');
await p.waitForTimeout(1400);
const after = await size();
const t1 = await toasts();

// 2) the tool options bar, both themes
const info = await p.evaluate(() => {
  const bar = document.querySelector('.attributes');
  if (!bar) return { bar: null };
  const num = bar.querySelector('input[type="number"]');
  const last = bar.lastElementChild;
  return {
    num_html: num ? num.outerHTML.slice(0, 260) : null,
    num_in_scrub: num ? !!num.closest('.scrub') : null,
    num_attrs: num ? { min: num.getAttribute('min'), max: num.getAttribute('max'), step: num.getAttribute('step') } : null,
    last_html: last ? last.outerHTML.slice(0, 400) : null,
  };
});
const bar = await p.$('.attributes');
if (bar) {
  const bb = await bar.boundingBox();
  const clip = { x: bb.x, y: bb.y, width: Math.min(bb.width, 900), height: bb.height };
  await p.screenshot({ path: '/downloads/minipaint-vulcan/bar2-dark.png', clip });
  await p.evaluate(() => window.VulcanApp.GUI.change_theme('light'));
  await p.waitForTimeout(700);
  await p.screenshot({ path: '/downloads/minipaint-vulcan/bar2-light.png', clip });
}
console.log(JSON.stringify({ values, before, after, toasts: t1, info }, null, 1));
await b.close();
