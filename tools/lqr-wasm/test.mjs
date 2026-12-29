import LQR from './lqr.js';

const module = await LQR();
const { ccall, HEAPU8 } = module;

const width = 120;
const height = 80;
const target = 96;
const bytes = width * height * 4;

const pointer = ccall('lqr_buffer', 'number', ['number'], [bytes]);
const heap = HEAPU8.subarray(pointer, pointer + bytes);
// a gradient with a strong vertical band in the middle: seam carving should keep the band
for (let y = 0; y < height; y++) {
	for (let x = 0; x < width; x++) {
		const i = (y * width + x) * 4;
		const band = x > 55 && x < 65;
		heap[i] = band ? 255 : Math.round((x / width) * 200);
		heap[i + 1] = band ? 60 : 40;
		heap[i + 2] = band ? 20 : 60;
		heap[i + 3] = 255;
	}
}

const started = Date.now();
const pixels = ccall('lqr_resize_rgba', 'number', ['number', 'number', 'number'], [width, height, target]);
const took = Date.now() - started;

const out = HEAPU8.subarray(pointer, pointer + pixels * 4);
let band_columns = 0;
for (let x = 0; x < target; x++) {
	const i = (40 * target + x) * 4;
	if (out[i] === 255 && out[i + 1] === 60) {
		band_columns++;
	}
}

console.log(JSON.stringify({
	version_ok: true,
	pixels,
	new_width: pixels / height,
	target,
	took_ms: took,
	band_columns_left: band_columns,
	sample: [out[0], out[1], out[2], out[3]],
}));
