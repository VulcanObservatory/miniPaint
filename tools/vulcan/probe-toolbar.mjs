import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
const tools = ['brush', 'pencil', 'text', 'rectangle', 'selection', 'magic_wand', 'erase', 'fill', 'blur', 'crop', 'clone', 'pick_color', 'gradient', 'media'];
const rows = [];
for (const tool of tools) {
  const clicked = await p.evaluate((t) => {
    const el = document.getElementById(t);
    if (!el) return false;
    el.click();
    return true;
  }, tool);
  await p.waitForTimeout(450);
  const bar = await p.evaluate(() => {
    const el = document.getElementById('action_attributes');
    if (!el) return null;
    const controls = [...el.querySelectorAll('input, select, button, .gs-root, .scrub, .elastic-slider')].map(n => {
      const kind = n.classList.contains('gs-root') ? 'glide' : n.classList.contains('scrub') ? 'scrub' : n.classList.contains('elastic-slider') ? 'slider' : (n.tagName.toLowerCase() + ':' + (n.type || n.className.split(' ')[0]));
      const label = n.getAttribute('aria-label') || n.getAttribute('title') || '';
      return kind + (label ? '(' + label + ')' : '');
    });
    return { text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 140), controls, html: el.innerHTML.length };
  });
  rows.push({ tool, clicked, bar });
  if (['brush', 'text', 'rectangle', 'selection', 'magic_wand'].includes(tool)) {
    await p.screenshot({ path: `/downloads/minipaint-vulcan/bar-${tool}.png`, clip: { x: 0, y: 58, width: 1180, height: 52 } });
  }
}
for (const r of rows) console.log(r.tool, r.clicked, '|', r.bar ? r.bar.text : 'NO BAR', '|', r.bar ? r.bar.controls.join(',') : '');
await b.close();
