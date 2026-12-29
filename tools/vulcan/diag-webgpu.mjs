import { chromium } from 'playwright';
const args = ['--no-sandbox','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-angle=swiftshader','--enable-webgpu-developer-features'];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
const p = await b.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
const out = await p.evaluate(async () => {
  const { create_ops, WebGpuOps } = await import('/glbridge/index.js');
  const W=8,H=2;
  const base = new Uint8Array(W*H*4);
  const vals=[255,0,0,255, 0,255,0,255, 0,0,255,255, 128,64,32,200];
  for (let i=0;i<4;i++) base.set(vals.slice(i*4,i*4+4), i*4);
  for (let i=4;i<W*H;i++) base.set([10,20,30,255], i*4);
  const gpu = await WebGpuOps.create();
  const cpu = await create_ops({prefer:'cpu'});
  const gA = await gpu.adjust(base,W,H,{brightness:0,contrast:1,saturation:1});
  const cA = await cpu.adjust(base,W,H,{brightness:0,contrast:1,saturation:1});
  const gA2 = await gpu.adjust(base,W,H,{brightness:0.08,contrast:1.35,saturation:1.4});
  const cA2 = await cpu.adjust(base,W,H,{brightness:0.08,contrast:1.35,saturation:1.4});
  const gB = await gpu.blur(base,W,H,1);
  const cB = await cpu.blur(base,W,H,1);
  return {base:[...base.slice(0,16)], gpu_identity:[...gA.slice(0,16)], cpu_identity:[...cA.slice(0,16)],
    gpu_adj:[...gA2.slice(0,16)], cpu_adj:[...cA2.slice(0,16)], gpu_blur:[...gB.slice(0,16)], cpu_blur:[...cB.slice(0,16)]};
});
console.log(JSON.stringify(out,null,1));
await b.close();
