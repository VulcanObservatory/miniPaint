/*
 * Export a copy of the document in the sizes the Observatório actually uses:
 * feed, story, post cover and the site hero. Original document is not touched.
 */

const PRESETS = {
	'Feed 4:5 — 1080x1350': [1080, 1350],
	'Quadrado — 1080x1080': [1080, 1080],
	'Story / Reels — 1080x1920': [1080, 1920],
	'Capa de post — 1200x630': [1200, 630],
	'Hero do site — 1600x900': [1600, 900],
	'Miniatura — 640x640': [640, 640],
};

export default {
	id: 'vulcao-export',
	name: 'Exportar para o Vulcão',
	version: '1.0.0',
	author: 'VulcanObservatory',
	description: 'Gera uma cópia do documento nos tamanhos que o Observatório usa (feed, story, capa de post, hero do site). O documento original não é alterado.',

	run(api) {
		var presets = Object.keys(PRESETS);

		api.dialog({
			title: 'Exportar para o Vulcão',
			params: [
				{ name: 'preset', title: 'Tamanho:', type: 'select', values: presets, value: presets[0] },
				{ name: 'fit', title: 'Ajuste:', type: 'select', values: ['Preencher e cortar', 'Caber inteiro'], value: 'Preencher e cortar' },
				{ name: 'format', title: 'Formato:', type: 'select', values: ['JPG', 'PNG', 'WEBP'], value: 'JPG' },
				{ name: 'quality', title: 'Qualidade:', range: [50, 100], value: 90 },
				{ name: 'name', title: 'Nome do arquivo:', value: 'vulcao' },
			],
			on_finish: function (params) {
				export_preset(api, params).catch(function (error) {
					api.notify('Falhou: ' + error.message, 'error');
				});
			},
		});
	},
};

async function export_preset(api, params) {
	var size = PRESETS[params.preset];
	var width = size[0];
	var height = size[1];
	var type = params.format;
	var quality = parseInt(params.quality, 10) / 100;

	var source = await api.export_file({ type: 'PNG' });
	var image = await api.image_from_blob(source);

	var canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	var ctx = canvas.getContext('2d');
	ctx.fillStyle = '#000000';
	ctx.fillRect(0, 0, width, height);
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';

	var scale = (params.fit === 'Caber inteiro')
		? Math.min(width / image.width, height / image.height)
		: Math.max(width / image.width, height / image.height);
	var draw_width = image.width * scale;
	var draw_height = image.height * scale;
	ctx.drawImage(image, (width - draw_width) / 2, (height - draw_height) / 2, draw_width, draw_height);

	var mime = (type === 'PNG') ? 'image/png' : (type === 'WEBP' ? 'image/webp' : 'image/jpeg');
	var blob = await new Promise(function (resolve) {
		canvas.toBlob(resolve, mime, quality);
	});
	if (!blob) {
		throw new Error('o navegador não gerou o arquivo');
	}

	var name = String(params.name || 'vulcao').replace(/\.[a-z0-9]+$/i, '');
	var extension = (type === 'JPG') ? 'jpg' : type.toLowerCase();
	api.save_blob(blob, name + '-' + width + 'x' + height + '.' + extension);
	api.notify('Exportado ' + width + 'x' + height + ' (' + type + ')');
}
