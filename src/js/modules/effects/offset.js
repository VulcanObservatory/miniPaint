import Base_effect_class from './abstract/effect.js';
import { whole_place } from './../../libs/filters/effect-area.js';

/**
 * Offset: the picture is moved by a number of pixels and wraps around the edges, the classic way to
 * make a texture tile without a seam.
 */
class Effects_offset_class extends Base_effect_class {

	constructor() {
		super('Offset', [
			{name: "x", title: "Shift x (%):", value: 50, range: [-100, 100]},
			{name: "y", title: "Shift y (%):", value: 50, range: [-100, 100]},
		]);
	}

	offset() {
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
		var shift_x = Math.round(w * parseFloat(params.x) / 100);
		var shift_y = Math.round(h * parseFloat(params.y) / 100);
		for (var y = 0; y < h; y++) {
			var sy = ((y - shift_y) % h + h) % h;
			for (var x = 0; x < w; x++) {
				var sx = ((x - shift_x) % w + w) % w;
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

export default Effects_offset_class;
