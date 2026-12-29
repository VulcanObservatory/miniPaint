import { chromium } from 'playwright';

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
await p.evaluate(() => { window.VulcanApp.GUI.modules['assets/browser'].assets(); });
await p.waitForTimeout(400);
await p.fill('.vo-assets-search', 'gato');
await p.keyboard.press('Enter');
await p.waitForFunction(() => /resultados/.test(document.querySelector('.vo-assets-status').textContent), { timeout: 60000 });
await p.waitForTimeout(3000);

// manual HTML5 drag: start on the first photo card, hover the canvas, screenshot, drop
const info = await p.evaluate(async () => {
  const card = document.querySelector('.vo-asset');
  const canvas = document.getElementById('canvas_minipaint');
  const rect = canvas.getBoundingClientRect();
  const dropX = rect.left + rect.width * 0.3;
  const dropY = rect.top + rect.height * 0.65;
  const dt = new DataTransfer();
  card.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
  canvas.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: dropX, clientY: dropY }));
  const ghost = document.querySelector('.vo-asset-ghost');
  return { dropX, dropY, ghostOn: ghost ? ghost.classList.contains('vo-on') : false, ghostSize: ghost ? ghost.style.width : null, title: card.querySelector('.vo-asset-name').textContent };
});
console.log('mid-drag:', JSON.stringify(info));
await p.screenshot({ path: '/downloads/minipaint-vulcan/drag-1-ghost.png' });

const landed = await p.evaluate(async ({ dropX, dropY }) => {
  const canvas = document.getElementById('canvas_minipaint');
  const dt = new DataTransfer();
  document.querySelector('.vo-asset').dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
  canvas.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX: dropX, clientY: dropY }));
  return true;
}, info);
await p.waitForTimeout(3000);
const layers = await p.evaluate(() => {
  const L = window.VulcanApp.Layers.get_layers();
  const act = L[L.length - 1];
  return { count: L.length, name: act && act.name, x: act && act.x, y: act && act.y, width: act && act.width, height: act && act.height, doc: { w: window.VulcanApp.Config.WIDTH, h: window.VulcanApp.Config.HEIGHT } };
});
console.log('landed:', JSON.stringify(layers));
await p.screenshot({ path: '/downloads/minipaint-vulcan/drag-2-landed.png' });
await b.close();
