import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [w, h] of [[1440, 900], [390, 780]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
  await p.evaluate(() => { window.VulcanApp.GUI.change_theme('light'); });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `/downloads/minipaint-vulcan/light2-${w}.png` });
  await p.close();
}
await b.close();
