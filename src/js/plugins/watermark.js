/*
 * Observatory mark on top of the art: text + ember square, on its own layer.
 */

const CORNERS = ['inferior direito', 'inferior esquerdo', 'superior direito', 'superior esquerdo'];

export default {
	id: 'vulcao-mark',
	name: 'Marca do Observatório',
	version: '1.0.0',
	author: 'VulcanObservatory',
	description: 'Assina a arte com "vulcao.org" e um quadrado laranja, num canto, em camada separada.',

	run(api) {
		api.dialog({
			title: 'Marca do Observatório',
			params: [
				{ name: 'text', title: 'Texto:', value: 'vulcao.org' },
				{ name: 'corner', title: 'Canto:', type: 'select', values: CORNERS, value: CORNERS[0] },
				{ name: 'size', title: 'Tamanho (% da largura):', range: [1, 8], value: 3 },
				{ name: 'opacity', title: 'Opacidade:', range: [20, 100], value: 85 },
			],
			on_finish: function (params) {
				stamp(api, params).catch(function (error) {
					api.notify('Falhou: ' + error.message, 'error');
				});
			},
		});
	},
};

async function stamp(api, params) {
	var size = api.size;
	if (!size.width || !size.height) {
		throw new Error('documento vazio');
	}

	var font_size = Math.max(10, Math.round(size.width * (parseInt(params.size, 10) / 100)));
	var pad = Math.round(font_size * 1.1);
	var square = Math.round(font_size * 0.55);
	var inset = Math.round(font_size * 0.45);
	var gap = Math.round(font_size * 0.35);

	var canvas = document.createElement('canvas');
	canvas.width = size.width;
	canvas.height = size.height;
	var ctx = canvas.getContext('2d');
	ctx.globalAlpha = parseInt(params.opacity, 10) / 100;
	ctx.font = '600 ' + font_size + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
	ctx.textBaseline = 'middle';

	var text = String(params.text || 'vulcao.org');
	var text_width = ctx.measureText(text).width;
	var box_width = inset + square + gap + text_width + gap;
	var box_height = Math.round(font_size * 1.5);

	var x = (params.corner.indexOf('direito') !== -1) ? size.width - pad - box_width : pad;
	var y = (params.corner.indexOf('superior') !== -1) ? pad : size.height - pad - box_height;
	x = Math.max(pad, Math.round(x));
	y = Math.max(pad, Math.round(y));

	// soft dark plate so the mark reads on light and busy photos
	ctx.fillStyle = 'rgba(11, 10, 9, 0.55)';
	ctx.beginPath();
	var radius = Math.round(font_size * 0.35);
	ctx.moveTo(x, y + radius);
	ctx.arcTo(x, y, x + box_width, y, radius);
	ctx.arcTo(x + box_width, y, x + box_width, y + box_height, radius);
	ctx.arcTo(x + box_width, y + box_height, x, y + box_height, radius);
	ctx.arcTo(x, y + box_height, x, y, radius);
	ctx.closePath();
	ctx.fill();

	ctx.fillStyle = '#ff4b1f';
	ctx.fillRect(x + inset, y + Math.round((box_height - square) / 2), square, square);

	ctx.fillStyle = '#efeae2';
	ctx.fillText(text, x + inset + square + gap, y + box_height / 2);

	await api.layers.add_image(canvas, 'Marca vulcao.org');
	api.notify('Marca adicionada como camada nova');
}
