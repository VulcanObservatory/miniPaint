import { chromium } from 'playwright';
const OUT = '/workspace/minipaint-vulcan/';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
const dump = async (tag) => {
  const list = await page.evaluate(() => [...document.querySelectorAll('.elastic-slider')].map(n => {
    const r = n.getBoundingClientRect();
    const src = n.previousElementSibling;
    return { id: src && src.id, w: Math.round(r.width), x: Math.round(r.x), y: Math.round(r.y), visible: r.width > 0 && r.height > 0 && n.offsetParent !== null };
  }));
  console.log(tag, JSON.stringify(list));
};
await dump('INIT');
// open the color panel / sidebar sections
await page.evaluate(() => { const b = document.querySelector('#toggle_color_channels_section_button'); if (b) b.click(); });
await page.waitForTimeout(400);
await dump('AFTER_COLOR');
// preview panel toggle
const toggled = await page.evaluate(() => {
  const cands = [...document.querySelectorAll('#preview, .preview_toggle, #canvas_preview_details, #toggle_preview')].map(e => e.id || e.className);
  const b = document.querySelector('#preview');
  if (b) b.click();
  return cands;
});
await page.waitForTimeout(500);
console.log('TOGGLED', JSON.stringify(toggled));
await dump('AFTER_PREVIEW');
await page.screenshot({ path: OUT + 'slider-state.png' });
await browser.close();
