/*
 * Palette of the current document, as swatches ready to paint with.
 */

export default {
	id: 'vulcao-palette',
	name: 'Paleta da imagem',
	version: '1.0.0',
	author: 'VulcanObservatory',
	description: 'Lê as cores dominantes do documento, mostra os códigos hex e as coloca nos quadradinhos de cor para pintar com elas.',

	run(api) {
		api.dialog({
			title: 'Paleta da imagem',
			params: [
				{ name: 'count', title: 'Quantidade de cores:', range: [4, 16], value: 8 },
			],
			on_finish: function (params) {
				build_palette(api, parseInt(params.count, 10)).catch(function (error) {
					api.notify('Falhou: ' + error.message, 'error');
				});
			},
		});
	},
};

async function build_palette(api, count) {
	var blob = await api.export_file({ type: 'PNG' });
	var colors = await api.palette_from_image(blob, count);
	if (!colors.length) {
		throw new Error('nenhuma cor encontrada');
	}
	api.set_swatches(colors);

	var chips = colors.map(function (hex) {
		return '<span style="background:' + hex + '" title="' + hex + '"></span>';
	}).join('');

	api.dialog({
		title: 'Paleta da imagem',
		params: [
			{ html: '<div class="vo-swatches">' + chips + '</div>' },
			{ title: 'Hex:', value: colors.join(' · ') },
			{ html: '<div class="vo-plugin-about">As cores já estão nos quadradinhos do painel <b>Cores</b>. Clique num deles para pintar.</div>' },
		],
	});
}
