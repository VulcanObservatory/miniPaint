import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const keys = await p.evaluate(() => Object.keys(window.VulcanApp.GUI.modules).filter(k => /effect|blur|filter/i.test(k)).slice(0, 20));
console.log(JSON.stringify(keys));
await b.close();
