import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const tb = await p.evaluate(() => { const r = document.querySelectorAll('.gs-root')[1].querySelector('.gs-trigger'); const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
await p.mouse.click(tb.x, tb.y);
await p.waitForTimeout(350);
const open = await p.evaluate(() => { const m = document.querySelector('.gs-menu[data-state="open"]'); return m ? { rows: [...m.querySelectorAll('.gs-option')].map(r => r.textContent.trim()), rect: m.getBoundingClientRect().toJSON() } : null; });
console.log('OPEN', JSON.stringify(open && { rows: open.rows.slice(0, 5), y: Math.round(open.rect.y) }));
if (open) {
  const rows = p.locator('.gs-menu[data-state="open"] .gs-option');
  const bb = await rows.nth(2).boundingBox();
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await p.waitForTimeout(80);
  await p.mouse.down();
  await p.mouse.up();
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => ({ v: document.getElementById('layer_composition').value, label: document.querySelectorAll('.gs-root')[1].querySelector('.gs-label').textContent }));
  console.log('AFTER', JSON.stringify(after));
}
await b.close();
