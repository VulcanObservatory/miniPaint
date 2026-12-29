import Base_effect_class from './abstract/effect.js';
import { whole_place } from './../../libs/filters/effect-area.js';

/**
 * Polar coordinates: the picture is read as a circle (rectangular to polar) or the circle is opened
 * back into a rectangle (polar to rectangular).
 */
class Effects_polar_class extends Base_effect_class {

	constructor() {
		super('Polar Coordinates', [
			{name: "mode", title: "Mode:", value: "rect_to_polar", values: ["rect_to_polar", "polar_to_rect"]},
		]);
	}

	polar() {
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
		var cx = w / 2;
		var cy = h / 2;
		var max_radius = Math.sqrt(cx * cx + cy * cy);
		var mode = params.mode || 'rect_to_polar';
		for (var y = 0; y < h; y++) {
			for (var x = 0; x < w; x++) {
				var sx;
				var sy;
				if (mode === 'rect_to_polar') {
					// the radius comes from the row, the angle from the column
					var radius = (y / h) * max_radius;
					var angle = (x / w) * Math.PI * 2;
					sx = Math.round(cx + Math.cos(angle) * radius);
					sy = Math.round(cy + Math.sin(angle) * radius);
				}
				else {
					var dx = x - cx;
					var dy = y - cy;
					var r = Math.sqrt(dx * dx + dy * dy);
					var a = Math.atan2(dy, dx);
					if (a < 0) {
						a += Math.PI * 2;
					}
					sx = Math.round((a / (Math.PI * 2)) * w);
					sy = Math.round((r / max_radius) * h);
				}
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

export default Effects_polar_class;
