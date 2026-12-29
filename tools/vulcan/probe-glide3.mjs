import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const theme of ['vulcan', 'light']) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
  await p.evaluate((t) => { window.VulcanApp.GUI.change_theme(t); }, theme);
  await p.waitForTimeout(700);
  await p.locator('.gs-trigger').first().click();
  await p.waitForTimeout(320);
  const menu = await p.evaluate(() => { const m = document.querySelector('.gs-menu[data-state="open"]'); const r = m.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; });
  await p.screenshot({ path: `/downloads/minipaint-vulcan/glide-${theme}-open.png`, clip: { x: Math.max(0, menu.x - 30), y: Math.max(0, menu.y - 40), width: menu.w + 200, height: menu.h + 70 } });
  const rows = p.locator('.gs-option');
  const n = await rows.count();
  const rb = await rows.nth(Math.min(2, n - 1)).boundingBox();
  await p.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await p.waitForTimeout(120);
  await p.screenshot({ path: `/downloads/minipaint-vulcan/glide-${theme}-glide.png`, clip: { x: Math.max(0, menu.x - 30), y: Math.max(0, menu.y - 40), width: menu.w + 200, height: menu.h + 70 } });
  await p.waitForTimeout(260);
  await p.mouse.down(); await p.mouse.up();
  await p.waitForTimeout(350);
  const after = await p.evaluate(() => ({ label: document.querySelector('.gs-root .gs-label').textContent, value: document.querySelector('select.gs-source').value }));
  console.log(theme, JSON.stringify(menu), JSON.stringify(after));
  await p.screenshot({ path: `/downloads/minipaint-vulcan/glide-${theme}-after.png`, clip: { x: 0, y: 58, width: 900, height: 52 } });
  await p.close();
}
await b.close();
