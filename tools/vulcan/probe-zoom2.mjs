import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const theme of ['vulcan', 'light']) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
  await p.evaluate((t) => { window.VulcanApp.GUI.change_theme(t); }, theme);
  await p.waitForTimeout(700);
  await p.screenshot({ path: `/downloads/minipaint-vulcan/hdr2x-${theme}.png`, clip: { x: 0, y: 0, width: 720, height: 58 } });
  await p.screenshot({ path: `/downloads/minipaint-vulcan/bar2x-${theme}.png`, clip: { x: 0, y: 58, width: 720, height: 48 } });
  await p.close();
}
await b.close();
