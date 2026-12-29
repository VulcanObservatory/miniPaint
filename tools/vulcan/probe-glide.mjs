import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const theme of ['vulcan', 'light']) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
  await p.evaluate((t) => { window.VulcanApp.GUI.change_theme(t); }, theme);
  await p.waitForTimeout(800);
  const info = await p.evaluate(() => ({
    selects: document.querySelectorAll('select').length,
    mounted: document.querySelectorAll('.gs-root').length,
    first: (() => { const r = document.querySelector('.gs-root'); if (!r) return null; const b = r.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), label: r.querySelector('.gs-label').textContent }; })()
  }));
  console.log(theme, JSON.stringify(info));
  await p.screenshot({ path: `/downloads/minipaint-vulcan/glide-${theme}-rest.png`, clip: { x: 0, y: 58, width: 900, height: 52 } });
  if (info.first) {
    await p.click('.gs-trigger');
    await p.waitForTimeout(320);
    const menu = await p.evaluate(() => { const m = document.querySelector('.gs-menu'); if (!m) return null; const r = m.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), rows: m.querySelectorAll('.gs-option').length, state: m.dataset.state }; });
    console.log(theme, 'menu', JSON.stringify(menu));
    if (menu) await p.screenshot({ path: `/downloads/minipaint-vulcan/glide-${theme}-open.png`, clip: { x: Math.max(0, menu.x - 10), y: Math.max(0, menu.y - 40), width: menu.w + 40, height: menu.h + 60 } });
    // glide: hover the third row and capture mid-glide
    const rows = await p.$$('.gs-option');
    if (rows.length > 2) {
      const rb = await rows[2].boundingBox();
      await p.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
      await p.waitForTimeout(110);
      await p.screenshot({ path: `/downloads/minipaint-vulcan/glide-${theme}-glide.png`, clip: { x: Math.max(0, menu.x - 10), y: Math.max(0, menu.y - 10), width: menu.w + 40, height: menu.h + 30 } });
      await p.waitForTimeout(240);
      await p.mouse.down();
      await p.mouse.up();
      await p.waitForTimeout(300);
      const after = await p.evaluate(() => ({ label: document.querySelector('.gs-label').textContent, value: document.querySelector('select.gs-source').value }));
      console.log(theme, 'picked', JSON.stringify(after));
    }
  }
  await p.close();
}
await b.close();
