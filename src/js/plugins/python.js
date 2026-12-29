/*
 * Python on the plugin shelf: opens the Python panel, where a script runs against the active layer
 * with Pillow and numpy, or in GIMP mode with the pdb compatibility layer.
 */

export default {
	id: 'vulcan-python',
	name: 'Python',
	version: '1.0.0',
	author: 'VulcanObservatory',
	description: 'Abre o console Python: rode um script contra a camada ativa, com Pillow e numpy, ou no modo GIMP (pdb).',

	run(api) {
		var module = window.VulcanPython;
		if (!module) {
			api.notify('O painel Python nao carregou.', 'error');
			return;
		}
		module.python();
	},
};
