import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
p.on('console', (m) => { if (m.type() === 'error') console.log('PAGE:', m.text().slice(0, 160)); });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.VulcanApp && window.VulcanApp.GUI, null, { timeout: 20000 });
await p.waitForTimeout(1200);

const shot_dialog = async (name) => {
  await p.evaluate(() => window.VulcanApp.GUI.modules['image/resize'].resize());
  await p.waitForTimeout(700);
  const dlg = await p.$('#popups .popup');
  const box = await dlg.boundingBox();
  await p.screenshot({ path: `/downloads/minipaint-vulcan/${name}.png`, clip: { x: box.x - 4, y: box.y - 4, width: Math.min(box.width + 8, 420), height: Math.min(box.height + 8, 300) } });
  await p.evaluate(() => { const c = document.querySelector('#popups .popup .buttons .button'); if (c) c.click(); });
  await p.waitForTimeout(400);
};

await shot_dialog('rings-dark');
const styles = await p.evaluate(() => {
  const g = (el) => { if (!el) return null; const c = getComputedStyle(el); return { border: c.borderTopWidth + ' ' + c.borderTopColor, shadow: c.boxShadow, bg: c.backgroundColor }; };
  return { track: g(document.querySelector('.ss-track')), radio: null };
});

// whole window, dark, to judge the texture
await p.screenshot({ path: '/downloads/minipaint-vulcan/texture-dark.png' });

// light theme through the app's own switch
await p.evaluate(() => window.VulcanApp.GUI.change_theme('light'));
await p.waitForTimeout(700);
await shot_dialog('rings-light');
await p.screenshot({ path: '/downloads/minipaint-vulcan/texture-light.png' });
console.log(JSON.stringify({ styles }));
await b.close();
