import Base_effect_class from './abstract/effect.js';
import { whole_place } from './../../libs/filters/effect-area.js';

/**
 * Vibrance: the muted colours move more than the saturated ones, so skin tones survive.
 */
class Effects_vibrance_class extends Base_effect_class {

	constructor() {
		super('Vibrance', [
			{name: "amount", title: "Amount:", value: 0.5, range: [-1, 1], step: 0.01},
		]);
	}

	vibrance() {
		return this.start();
	}

	change(canvas, params, place = whole_place(canvas)) {
		var ctx = canvas.getContext('2d', { willReadFrequently: true });
		var data = ctx.getImageData(0, 0, canvas.width, canvas.height);
		ctx.putImageData(this.change_data(data, params, place), 0, 0);
		return canvas;
	}

	change_data(data, params, place) {
		var amount = parseFloat(params.amount);
		for (var i = 0; i < data.data.length; i += 4) {
			var r = data.data[i] / 255;
			var g = data.data[i + 1] / 255;
			var b = data.data[i + 2] / 255;
			var max = Math.max(r, g, b);
			var min = Math.min(r, g, b);
			var saturation = max - min;
			// the less saturated a pixel is, the more it moves
			var weight = amount * (1 - saturation);
			var average = (r + g + b) / 3;
			data.data[i] = (average + (r - average) * (1 + weight)) * 255;
			data.data[i + 1] = (average + (g - average) * (1 + weight)) * 255;
			data.data[i + 2] = (average + (b - average) * (1 + weight)) * 255;
		}
		return data;
	}

}

export default Effects_vibrance_class;
