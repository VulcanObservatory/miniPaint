import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.VulcanApp && window.VulcanApp.GUI, null, { timeout: 20000 });
await p.waitForTimeout(3000);
const quiet = await p.evaluate(() => [...document.querySelectorAll('.alertify .ajs-message, .alertify-notifier .ajs-message')].map((e) => e.textContent.trim()));
const shots = [];
// now do exactly what the probe did: open the dialog, then click its first button
await p.evaluate(() => window.VulcanApp.GUI.modules['image/resize'].resize());
await p.waitForTimeout(700);
const after_open = await p.evaluate(() => [...document.querySelectorAll('.alertify .ajs-message, .alertify-notifier .ajs-message')].map((e) => e.textContent.trim()));
const btn = await p.evaluate(() => {
  const b = document.querySelector('#popups .popup .buttons .button');
  return b ? { text: b.textContent.trim(), cls: b.className } : null;
});
if (btn) { await p.click('#popups .popup .buttons .button'); }
await p.waitForTimeout(900);
const after_click = await p.evaluate(() => [...document.querySelectorAll('.alertify .ajs-message, .alertify-notifier .ajs-message')].map((e) => e.textContent.trim()));
console.log(JSON.stringify({ quiet, after_open, button: btn, after_click, errs: errs.slice(0, 6) }, null, 1));
await b.close();
