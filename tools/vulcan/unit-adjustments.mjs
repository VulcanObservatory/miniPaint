import { get_default_data, compile_adjustment, apply_adjustment } from '/workspace/mp/fork/src/js/libs/adjustments.js';
// brightness_contrast at its defaults changes nothing, so compile_adjustment returns null by design
const out = {};
for (const kind of ['invert', 'posterize']) {
  const data = get_default_data(kind);
  const program = compile_adjustment(data);
  // run on a 4 pixel image: black, mid, white, orange
  const px = new Uint8ClampedArray([0,0,0,255, 128,128,128,255, 255,255,255,255, 255,75,31,255]);
  apply_adjustment(px, program);
  out[kind] = { data, pixels: Array.from(px) };
}
// posterize at 4 levels and brightness/contrast sanity
const p4 = get_default_data('posterize');
const prog4 = compile_adjustment(p4);
const px4 = new Uint8ClampedArray([0,0,0,255, 100,100,100,255, 200,200,200,255, 255,255,255,255]);
apply_adjustment(px4, prog4);
out.posterize4 = Array.from(px4);
console.log(JSON.stringify(out, null, 1));
