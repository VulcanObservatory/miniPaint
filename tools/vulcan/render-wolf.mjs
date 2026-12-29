import { chromium } from 'playwright';
import fs from 'fs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 420, height: 140 } });
await p.setContent(fs.readFileSync('/tmp/wolf.html','utf8'));
await p.waitForTimeout(400);
await p.screenshot({ path: '/workspace/minipaint-vulcan/wolf-check.png' });
await b.close();
