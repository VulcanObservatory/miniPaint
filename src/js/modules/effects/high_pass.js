import Base_effect_class from './abstract/effect.js';
import { whole_place } from './../../libs/filters/effect-area.js';

/**
 * High Pass: grey picture with the detail kept around the middle grey, the layer photographers blend
 * in overlay to sharpen without halos.
 */
class Effects_high_pass_class extends Base_effect_class {

	constructor() {
		super('High Pass', [
			{name: "radius", title: "Radius:", value: 4, range: [1, 40]},
			{name: "contrast", title: "Contrast:", value: 100, range: [50, 400]},
		]);
	}

	high_pass() {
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
		var contrast = parseFloat(params.contrast) / 100;
		var blurred = this.box_blur(src, w, h, radius);
		for (var i = 0; i < src.length; i += 4) {
			var grey = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114);
			var soft = (blurred[i] * 0.299 + blurred[i + 1] * 0.587 + blurred[i + 2] * 0.114);
			var value = 128 + (grey - soft) * contrast;
			data.data[i] = value;
			data.data[i + 1] = value;
			data.data[i + 2] = value;
			data.data[i + 3] = src[i + 3];
		}
		return data;
	}

	/**
	 * box blur, two passes so it is close enough to a gaussian for a high pass
	 */
	box_blur(src, w, h, radius) {
		var temp = new Uint8ClampedArray(src);
		var out = new Uint8ClampedArray(src);
		for (var pass = 0; pass < 2; pass++) {
			var input = pass === 0 ? src : temp;
			for (var y = 0; y < h; y++) {
				for (var x = 0; x < w; x++) {
					var r = 0, g = 0, b = 0, count = 0;
					for (var k = -radius; k <= radius; k++) {
						var sx = Math.max(0, Math.min(w - 1, x + k));
						var si = (y * w + sx) * 4;
						r += input[si];
						g += input[si + 1];
						b += input[si + 2];
						count++;
					}
					var di = (y * w + x) * 4;
					temp[di] = r / count;
					temp[di + 1] = g / count;
					temp[di + 2] = b / count;
					temp[di + 3] = input[di + 3];
				}
			}
			var vertical = new Uint8ClampedArray(temp);
			for (var x2 = 0; x2 < w; x2++) {
				for (var y2 = 0; y2 < h; y2++) {
					var r2 = 0, g2 = 0, b2 = 0, count2 = 0;
					for (var k2 = -radius; k2 <= radius; k2++) {
						var sy = Math.max(0, Math.min(h - 1, y2 + k2));
						var si2 = (sy * w + x2) * 4;
						r2 += vertical[si2];
						g2 += vertical[si2 + 1];
						b2 += vertical[si2 + 2];
						count2++;
					}
					var di2 = (y2 * w + x2) * 4;
					out[di2] = r2 / count2;
					out[di2 + 1] = g2 / count2;
					out[di2 + 2] = b2 / count2;
					out[di2 + 3] = vertical[di2 + 3];
				}
			}
			temp = new Uint8ClampedArray(out);
		}
		return out;
	}

}

export default Effects_high_pass_class;
