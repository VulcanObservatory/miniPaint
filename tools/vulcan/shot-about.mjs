import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const r = await p.evaluate(() => {
  const A = window.VulcanApp;
  A.GUI.modules['help/about'].about();
  return 'ok';
});
await p.waitForTimeout(800);
const txt = await p.evaluate(() => {
  const d = [...document.querySelectorAll('.dialog, .modal, .popup')].pop();
  return d ? d.innerText : document.body.innerText.slice(0,0);
});
console.log(txt.slice(0, 1200));
await p.screenshot({ path: '/downloads/minipaint-vulcan/about-license.png' });
await b.close();
