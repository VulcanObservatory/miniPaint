import { chromium } from 'playwright';

const args = ['--no-sandbox', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=swiftshader', '--enable-webgpu-developer-features'];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
const p = await b.newPage();
await p.goto('http://127.0.0.1:8899/', { waitUntil: 'domcontentloaded' });
const out = await p.evaluate(async () => {
  if (!navigator.gpu) return { ok: false, why: 'navigator.gpu missing' };
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return { ok: false, why: 'no adapter' };
  const info = adapter.info || {};
  const device = await adapter.requestDevice();
  const W = 64, H = 64;
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const x = i % W, y = (i / W) | 0;
    const on = (x < 32) !== (y < 32);
    data[i * 4] = on ? 255 : 0;
    data[i * 4 + 1] = on ? 255 : 0;
    data[i * 4 + 2] = on ? 255 : 0;
    data[i * 4 + 3] = 255;
  }
  const module = device.createShaderModule({
    code: `
      @group(0) @binding(0) var<storage, read> src: array<u32>;
      @group(0) @binding(1) var<storage, read_write> dst: array<u32>;
      @compute @workgroup_size(8, 8)
      fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
        let w = ${W}u; let h = ${H}u;
        if (gid.x >= w || gid.y >= h) { return; }
        var r = 0u; var g = 0u; var b = 0u; var n = 0u;
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) {
            let x = clamp(i32(gid.x) + dx, 0, i32(w) - 1);
            let y = clamp(i32(gid.y) + dy, 0, i32(h) - 1);
            let px = src[u32(y) * w + u32(x)];
            r += px & 255u; g += (px >> 8u) & 255u; b += (px >> 16u) & 255u; n += 1u;
          }
        }
        let a = src[gid.y * w + gid.x] >> 24u;
        dst[gid.y * w + gid.x] = (r / n) | ((g / n) << 8u) | ((b / n) << 16u) | (a << 24u);
      }`
  });
  const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });
  const bytes = W * H * 4;
  const srcBuf = device.createBuffer({ size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  const dstBuf = device.createBuffer({ size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
  const readBuf = device.createBuffer({ size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  device.queue.writeBuffer(srcBuf, 0, data);
  const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: srcBuf } }, { binding: 1, resource: { buffer: dstBuf } }] });
  const enc = device.createCommandEncoder();
  const pass = enc.beginComputePass();
  pass.setPipeline(pipeline); pass.setBindGroup(0, bind);
  pass.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(H / 8));
  pass.end();
  enc.copyBufferToBuffer(dstBuf, 0, readBuf, 0, bytes);
  const t0 = performance.now();
  device.queue.submit([enc.finish()]);
  await readBuf.mapAsync(GPUMapMode.READ);
  const ms = performance.now() - t0;
  const res = new Uint8Array(readBuf.getMappedRange().slice(0));
  readBuf.unmap();
  // a blurred checkerboard must have grey pixels at the edges
  let grey = 0, pure = 0;
  for (let i = 0; i < W * H; i++) {
    const v = res[i * 4];
    if (v > 40 && v < 215) grey++; else pure++;
  }
  return { ok: true, adapter: info.vendor || info.description || 'unknown', ms: +ms.toFixed(2), grey, pure, sample: [res[0], res[4], res[(32) * 4]] };
});
console.log(JSON.stringify(out));
await b.close();
