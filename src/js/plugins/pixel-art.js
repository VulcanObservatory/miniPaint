/*
 * Pixel art pass: reduce the document to big blocks and a small palette, then bring it
 * back to the original size with hard edges. Added as a new layer, so undo works.
 */

export default {
	id: 'vulcao-pixel',
	name: 'Pixel art',
	version: '1.0.0',
	author: 'VulcanObservatory',
	description: 'Transforma a imagem em pixel art: junta os pixels em blocos, reduz a paleta e devolve no tamanho original, com bordas duras. Entra como camada nova.',

	run(api) {
		api.dialog({
			title: 'Pixel art',
			params: [
				{ name: 'block', title: 'Tamanho do bloco:', type: 'select', values: ['2', '3', '4', '6', '8', '12', '16'], value: '4' },
				{ name: 'colors', title: 'Níveis de cor:', type: 'select', values: ['Original', '64', '32', '16', '8'], value: 'Original' },
			],
			on_finish: function (params) {
				pixelate(api, parseInt(params.block, 10), params.colors).catch(function (error) {
					api.notify('Falhou: ' + error.message, 'error');
				});
			},
		});
	},
};

async function pixelate(api, block, colors) {
	var size = api.size;
	if (!size.width || !size.height) {
		throw new Error('documento vazio');
	}

	var source = await api.export_file({ type: 'PNG' });
	var image = await api.image_from_blob(source);

	var small = document.createElement('canvas');
	small.width = Math.max(1, Math.round(size.width / block));
	small.height = Math.max(1, Math.round(size.height / block));
	var small_ctx = small.getContext('2d');
	small_ctx.imageSmoothingEnabled = true;
	small_ctx.drawImage(image, 0, 0, small.width, small.height);

	if (colors !== 'Original') {
		var levels = parseInt(colors, 10);
		var steps = Math.max(2, Math.round(Math.pow(levels, 1 / 3)));
		var frame = small_ctx.getImageData(0, 0, small.width, small.height);
		var data = frame.data;
		for (var i = 0; i < data.length; i += 4) {
			data[i] = Math.round(Math.round(data[i] / 255 * (steps - 1)) / (steps - 1) * 255);
			data[i + 1] = Math.round(Math.round(data[i + 1] / 255 * (steps - 1)) / (steps - 1) * 255);
			data[i + 2] = Math.round(Math.round(data[i + 2] / 255 * (steps - 1)) / (steps - 1) * 255);
		}
		small_ctx.putImageData(frame, 0, 0);
	}

	var out = document.createElement('canvas');
	out.width = size.width;
	out.height = size.height;
	var ctx = out.getContext('2d');
	ctx.imageSmoothingEnabled = false;
	ctx.drawImage(small, 0, 0, small.width, small.height, 0, 0, out.width, out.height);

	await api.layers.add_image(out, 'Pixel art ' + block + 'px');
	api.notify('Pixel art adicionada como camada nova');
}
