import { chromium } from 'playwright';

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const width of [1440, 390]) {
  for (const theme of ['vulcan', 'light']) {
    const p = await b.newPage({ viewport: { width, height: width === 390 ? 780 : 900 } });
    await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
    await p.evaluate((t) => { window.VulcanApp.GUI.change_theme(t); }, theme);
    await p.waitForTimeout(700);
    const rects = await p.evaluate(() => {
      const r = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), display: cs.display, pos: cs.position }; };
      return { header: r('#vo_header'), menu: r('.main_menu'), bar: r('.main_menu > ul.menu_bar'), submenu: r('.submenu'), tools: r('#tools_container') };
    });
    console.log(width, theme, JSON.stringify(rects));
    await p.screenshot({ path: `/downloads/minipaint-vulcan/menubar-${width}-${theme}.png`, clip: { x: 0, y: 0, width, height: Math.min(230, width === 390 ? 230 : 230) } });
    await p.close();
  }
}
await b.close();
