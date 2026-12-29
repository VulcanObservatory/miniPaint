import Base_effect_class from './abstract/effect.js';
import { whole_place } from './../../libs/filters/effect-area.js';

/**
 * Ripple: pixels are pushed by a sine wave that fades out from the center
 */
class Effects_ripple_class extends Base_effect_class {

	constructor() {
		super('Ripple', [
			{name: "amount", title: "Amount:", value: 6, range: [1, 25]},
			{name: "wavelength", title: "Wavelength:", value: 12, range: [2, 50]},
			{name: "phase", title: "Phase:", value: 0, range: [0, 360]},
		]);
	}

	ripple() {
		return this.start();
	}

	change(canvas, params, place = whole_place(canvas)) {
		// works on the canvas it is given: the same path serves the preview and the layer
		var ctx = canvas.getContext('2d', { willReadFrequently: true });
		var data = ctx.getImageData(0, 0, canvas.width, canvas.height);
		ctx.putImageData(this.change_data(data, params, place), 0, 0);
		return canvas;
	}

	change_data(data, params, place) {
		var src = new Uint8ClampedArray(data.data);
		var w = data.width;
		var h = data.height;
		var amp = Math.min(w, h) * parseFloat(params.amount) / 100;
		var len = Math.max(2, Math.min(w, h) * parseFloat(params.wavelength) / 100);
		var phase = parseFloat(params.phase) * Math.PI / 180;
		var cx = w / 2;
		var cy = h / 2;
		var max_dist = Math.sqrt(cx * cx + cy * cy);
		for (var y = 0; y < h; y++) {
			for (var x = 0; x < w; x++) {
				var dx = x - cx;
				var dy = y - cy;
				var dist = Math.sqrt(dx * dx + dy * dy);
				var fall = 1 - dist / max_dist;
				if (fall <= 0) {
					continue;
				}
				var offset = Math.sin(dist / len * Math.PI * 2 + phase) * amp * fall;
				var sx = Math.round(x + (dx / (dist || 1)) * offset);
				var sy = Math.round(y + (dy / (dist || 1)) * offset);
				sx = Math.max(0, Math.min(w - 1, sx));
				sy = Math.max(0, Math.min(h - 1, sy));
				var si = (sy * w + sx) * 4;
				var di = (y * w + x) * 4;
				data.data[di] = src[si];
				data.data[di + 1] = src[si + 1];
				data.data[di + 2] = src[si + 2];
				data.data[di + 3] = src[si + 3];
			}
		}
		return data;
	}

}

export default Effects_ripple_class;
