import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.evaluate(() => { window.VulcanApp.GUI.change_theme('light'); });
await p.waitForTimeout(600);
console.log(JSON.stringify(await p.evaluate(() => {
  const el = document.getElementById('canvas_minipaint');
  const cw = document.querySelector('.canvas_wrapper');
  return { canvasFilter: getComputedStyle(el).filter, canvasBg: getComputedStyle(el).backgroundColor, wrapperBg: getComputedStyle(cw).backgroundColor, wrapperFilter: getComputedStyle(cw).filter };
})));
await b.close();
