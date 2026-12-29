import app from './../../app.js';
import config from './../../config.js';
import Dialog_class from './../../libs/popup.js';
import LQR from './../../libs/lqr/lqr.js';
import alertify from './../../../../node_modules/alertifyjs/build/alertify.min.js';

/**
 * Seam carving: reduce the layer width by removing the paths of least energy, so what matters in the
 * picture keeps its shape instead of being squeezed. The carving itself is liblqr (LGPL-3.0),
 * compiled to WebAssembly from the same C sources the GIMP plug-in uses.
 */
class Image_seam_carve_class {

	constructor() {
		this.POP = new Dialog_class();
		this.module = null;
	}

	seam_carve() {
		if (!config.layer || config.layer.type !== 'image') {
			alertify.error('Selecione uma camada de imagem.');
			return;
		}
		var self = this;
		this.POP.show({
			title: 'Redimensionar por costura',
			params: [
				{html: '<div class="vo-plugin-about">Remove as colunas de menor energia, entao o assunto da foto nao e espremido como num redimensionamento normal. Roda na sua maquina, com a liblqr compilada para WebAssembly.</div>'},
				{name: 'width', title: 'Nova largura (%):', value: 80, range: [10, 95]},
			],
			on_finish: function (params) {
				self.apply(parseInt(params.width, 10)).catch(function (error) {
					alertify.error('Falhou: ' + error.message);
				});
			},
		});
	}

	async load() {
		if (!this.module) {
			this.module = await LQR();
		}
		return this.module;
	}

	async apply(percent) {
		var canvas = app.Layers.convert_layer_to_canvas();
		var width = canvas.width;
		var height = canvas.height;
		var target = Math.max(1, Math.round(width * percent / 100));
		if (target >= width) {
			alertify.error('A nova largura precisa ser menor que a atual.');
			return;
		}
		var module = await this.load();
		var { ccall, HEAPU8 } = module;

		var source = canvas.getContext('2d').getImageData(0, 0, width, height).data;
		var bytes = width * height * 4;
		var pointer = ccall('lqr_buffer', 'number', ['number'], [bytes]);
		HEAPU8.set(source, pointer);

		var started = Date.now();
		var pixels = ccall('lqr_resize_rgba', 'number', ['number', 'number', 'number', 'number'], [width, height, target, 4]);
		if (pixels <= 0) {
			alertify.error('A costura nao pode ser calculada nesta imagem.');
			return;
		}
		var carved = HEAPU8.slice(pointer, pointer + pixels * 4);

		var result = document.createElement('canvas');
		result.width = target;
		result.height = height;
		var ctx = result.getContext('2d');
		var image_data = ctx.createImageData(target, height);
		image_data.data.set(carved);
		ctx.putImageData(image_data, 0, 0);

		app.State.do_action(new app.Actions.Insert_layer_action({
			name: 'costura-' + target + 'px.png',
			x: config.layer.x || 0,
			y: config.layer.y || 0,
			width: target,
			height: height,
			width_original: target,
			height_original: height,
			type: 'image',
			data: result,
		}, false));
		alertify.success('Costura pronta: ' + width + ' para ' + target + ' px em ' + (Date.now() - started) + ' ms.');
	}

}

export default Image_seam_carve_class;
