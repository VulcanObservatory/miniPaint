import Base_effect_class from './abstract/effect.js';
import { whole_place } from './../../libs/filters/effect-area.js';

/**
 * Wave: rows and columns are pushed by a sine, horizontally and vertically.
 */
class Effects_wave_class extends Base_effect_class {

	constructor() {
		super('Wave', [
			{name: "amplitude", title: "Amplitude:", value: 5, range: [1, 30]},
			{name: "wavelength", title: "Wavelength:", value: 20, range: [2, 100]},
			{name: "phase", title: "Phase:", value: 0, range: [0, 360]},
			{name: "direction", title: "Direction:", value: "both", values: ["both", "horizontal", "vertical"]},
		]);
	}

	wave() {
		return this.start();
	}

	change(canvas, params, place = whole_place(canvas)) {
		var ctx = canvas.getContext('2d', { willReadFrequently: true });
		var data = ctx.getImageData(0, 0, canvas.width, canvas.height);
		ctx.putImageData(this.change_data(data, params, place), 0, 0);
		return canvas;
	}

	change_data(data, params, place) {
		var src = new Uint8ClampedArray(data.data);
		var w = data.width;
		var h = data.height;
		var size = Math.min(w, h);
		var amplitude = size * parseFloat(params.amplitude) / 100;
		var wavelength = Math.max(2, size * parseFloat(params.wavelength) / 100);
		var phase = parseFloat(params.phase) * Math.PI / 180;
		var direction = params.direction || 'both';
		for (var y = 0; y < h; y++) {
			for (var x = 0; x < w; x++) {
				var dx = 0;
				var dy = 0;
				if (direction !== 'vertical') {
					dx = Math.sin(y / wavelength * Math.PI * 2 + phase) * amplitude;
				}
				if (direction !== 'horizontal') {
					dy = Math.sin(x / wavelength * Math.PI * 2 + phase) * amplitude;
				}
				var sx = Math.max(0, Math.min(w - 1, Math.round(x + dx)));
				var sy = Math.max(0, Math.min(h - 1, Math.round(y + dy)));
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

export default Effects_wave_class;
