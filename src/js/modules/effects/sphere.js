import Base_effect_class from './abstract/effect.js';
import { whole_place } from './../../libs/filters/effect-area.js';

/**
 * Sphere: circle is mapped like a ball, pixels near the center are enlarged
 */
class Effects_sphere_class extends Base_effect_class {

	constructor() {
		super('Sphere', [
			{name: "amount", title: "Amount:", value: 50, range: [1, 100]},
			{name: "radius", title: "Radius:", value: 50, range: [1, 100]},
			{name: "x", title: "Center x:", value: 50, range: [0, 100]},
			{name: "y", title: "Center y:", value: 50, range: [0, 100]},
		]);
	}

	sphere() {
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
		var cx = w * parseFloat(params.x) / 100;
		var cy = h * parseFloat(params.y) / 100;
		var radius = Math.min(w, h) * parseFloat(params.radius) / 100;
		var strength = parseFloat(params.amount) / 100;
		var r2 = radius * radius;
		for (var y = Math.max(0, Math.floor(cy - radius)); y < Math.min(h, Math.ceil(cy + radius)); y++) {
			for (var x = Math.max(0, Math.floor(cx - radius)); x < Math.min(w, Math.ceil(cx + radius)); x++) {
				var dx = x - cx;
				var dy = y - cy;
				var dist2 = dx * dx + dy * dy;
				if (dist2 >= r2) {
					continue;
				}
				var d = Math.sqrt(dist2) / radius;
				// pull samples toward the center, more near the middle
				var factor = 1 - strength * Math.cos(d * Math.PI / 2);
				if (factor <= 0) {
					continue;
				}
				var sx = Math.round(cx + dx * factor);
				var sy = Math.round(cy + dy * factor);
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

export default Effects_sphere_class;
