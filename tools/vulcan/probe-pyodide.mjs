import { chromium } from 'playwright';

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const pyo = [];
p.on('request', (r) => {
  const u = r.url();
  if (/pyodide|\.whl|python_stdlib/i.test(u)) {
    pyo.push(u.replace('http://127.0.0.1:8899', 'LOCAL'));
  }
});
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
await p.evaluate(() => { window.VulcanApp.GUI.modules['tools/python'].python(); });
await p.waitForTimeout(400);
await p.evaluate(() => {
  const el = document.querySelector('.vo-python-editor, textarea');
  if (el) {
    el.value = "from PIL import Image\nimg = img.convert('RGBA')\nout = img.transpose(Image.FLIP_LEFT_RIGHT)\n";
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
});
const runBtn = await p.$('.vo-python-run, button:has-text("Rodar")');
if (runBtn) { await runBtn.click(); } else { console.log('no run button'); }
await p.waitForFunction(() => {
  const t = document.body.innerText;
  return /Pronto\./.test(t) || /Nova camada/.test(t) || /Erro/.test(t);
}, { timeout: 180000 }).catch(() => console.log('timeout waiting for python'));
await p.waitForTimeout(1000);
const status = await p.evaluate(() => {
  const el = document.querySelector('.vo-python-status, .vo-python-out');
  return el ? el.textContent : document.body.innerText.slice(-400);
});
console.log('STATUS:', String(status).slice(0, 300));
console.log('PYODIDE REQUESTS:');
[...new Set(pyo)].forEach((u) => console.log(' ', u));
await p.screenshot({ path: '/downloads/minipaint-vulcan/pyodide-local.png' });
await b.close();
