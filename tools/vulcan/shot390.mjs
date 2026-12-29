import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const theme of ['vulcan', 'light']) {
  const p = await b.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
  await p.evaluate((t) => { window.VulcanApp.GUI.change_theme(t); }, theme);
  await p.waitForTimeout(900);
  await p.screenshot({ path: `/downloads/minipaint-vulcan/p390-${theme}.png` });
  await p.close();
}
await b.close();
