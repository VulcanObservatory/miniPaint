import Base_effect_class from './abstract/effect.js';
import { whole_place } from './../../libs/filters/effect-area.js';

/**
 * Minimum / Maximum: each pixel takes the darkest or the lightest value of its neighbourhood, the
 * classic way to shrink or grow light areas (erode and dilate).
 */
class Effects_minmax_class extends Base_effect_class {

	constructor() {
		super('Minimum / Maximum', [
			{name: "mode", title: "Mode:", value: "minimum", values: ["minimum", "maximum"]},
			{name: "radius", title: "Radius:", value: 2, range: [1, 20]},
		]);
	}

	minmax() {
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
		var radius = Math.max(1, Math.round(parseFloat(params.radius)));
		var minimum = (params.mode || 'minimum') === 'minimum';
		for (var y = 0; y < h; y++) {
			for (var x = 0; x < w; x++) {
				var best = minimum ? 255 * 3 : -1;
				var best_index = (y * w + x) * 4;
				for (var ky = -radius; ky <= radius; ky++) {
					var sy = y + ky;
					if (sy < 0 || sy >= h) {
						continue;
					}
					for (var kx = -radius; kx <= radius; kx++) {
						var sx = x + kx;
						if (sx < 0 || sx >= w) {
							continue;
						}
						var si = (sy * w + sx) * 4;
						var value = src[si] + src[si + 1] + src[si + 2];
						if ((minimum && value < best) || (!minimum && value > best)) {
							best = value;
							best_index = si;
						}
					}
				}
				var di = (y * w + x) * 4;
				data.data[di] = src[best_index];
				data.data[di + 1] = src[best_index + 1];
				data.data[di + 2] = src[best_index + 2];
				data.data[di + 3] = src[best_index + 3];
			}
		}
		return data;
	}

}

export default Effects_minmax_class;
