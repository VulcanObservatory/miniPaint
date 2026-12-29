import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1400);
const out = await p.evaluate(async () => {
  const mods = window.VulcanApp.GUI.modules;
  const results = {};
  for (const key of ['image/resize', 'file/save', 'effects/grains']) {
    const m = mods[key];
    if (!m) { results[key] = 'missing'; continue; }
    const fn = typeof m === 'function' ? m : (m.resize || m.save || m.grains || m.open);
    try { fn.call(m); } catch (e) { results[key] = 'throw:' + String(e).slice(0, 60); continue; }
    await new Promise(r => setTimeout(r, 500));
    const pop = document.querySelector('#popups .popup');
    results[key] = pop ? { hasCheckbox: !!pop.querySelector('input[type=checkbox]'), html: pop.innerHTML.slice(0, 180) } : 'no-popup';
    if (pop) break;
  }
  return results;
});
console.log(JSON.stringify(out, null, 1).slice(0, 1500));
await b.close();
