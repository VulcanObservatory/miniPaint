import { chromium } from 'playwright';

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const reqs = [];
p.on('request', (r) => {
  const u = r.url();
  if (/\/pyodide\/|jsdelivr\.net\/pyodide/i.test(u)) {
    reqs.push(u.replace('http://127.0.0.1:8899', 'LOCAL').replace(/^https:\/\/cdn\.jsdelivr\.net/, 'CDN'));
  }
});

// 1. fresh load + open the panel: no runtime download at all
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await p.evaluate(() => { window.VulcanApp.GUI.modules['tools/python'].python(); });
await p.waitForTimeout(1500);
const afterOpen = reqs.length;
await p.screenshot({ path: '/downloads/minipaint-vulcan/pylazy-1-antes.png' });

// 2. first Run: the runtime comes down now
await p.evaluate(() => {
  const el = document.querySelector('.vo-python-code');
  el.value = "from PIL import Image\nout = img.convert('RGBA').transpose(Image.FLIP_LEFT_RIGHT)\n";
});
await p.click('.vo-python-run');
await p.waitForTimeout(120);
await p.screenshot({ path: '/downloads/minipaint-vulcan/pylazy-2-baixando.png' });
const loadingText = await p.evaluate(() => {
  const btn = document.querySelector('.vo-python-run');
  const st = document.querySelector('.vo-python-status');
  return { button: btn.textContent, disabled: btn.disabled, status: st.textContent };
});
await p.waitForFunction(() => /Pronto\.|Erro\./.test(document.querySelector('.vo-python-status').textContent), { timeout: 180000 });
await p.waitForTimeout(500);
const afterFirst = reqs.length;
const firstStatus = await p.evaluate(() => document.querySelector('.vo-python-status').textContent);

// 3. second Run: reuse, no new downloads
await p.click('.vo-python-run');
await p.waitForFunction(() => /Pronto\.|Erro\./.test(document.querySelector('.vo-python-status').textContent), { timeout: 180000 });
await p.waitForTimeout(800);
const afterSecond = reqs.length;
const secondStatus = await p.evaluate(() => document.querySelector('.vo-python-status').textContent);
await p.screenshot({ path: '/downloads/minipaint-vulcan/pylazy-3-segundo-run.png' });

console.log('requests after page load + panel open:', afterOpen);
console.log('loading state on first run:', JSON.stringify(loadingText));
console.log('requests after first Run:', afterFirst, '| status:', firstStatus);
console.log('requests after second Run:', afterSecond, '| status:', secondStatus);
console.log('all requests:');
[...new Set(reqs)].forEach((u) => console.log('  ', u));
await b.close();
