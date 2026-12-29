/*
 * Tools > Plugins: the plugin shelf. A card per plugin, with what it does, whether it is on, and a
 * button to run it. Installation is a URL that registers itself, so a GIMP script or a Python
 * script can live on the same shelf as the built in ones.
 */

import app from './../../app.js';
import alertify from './../../../../node_modules/alertifyjs/build/alertify.min.js';

class Tools_plugins_class {

	plugins() {
		this.build();
		this.render();
		this.panel.classList.add('vo-open');
	}

	build() {
		if (this.panel) {
			return;
		}
		var panel = document.createElement('div');
		panel.className = 'vo-plugins';
		panel.innerHTML = ''
			+ '<div class="vo-plugins-panel">'
			+ '<div class="vo-panel-head"><span class="vo-panel-title">Plugins</span>'
			+ '<button type="button" class="vo-panel-close" aria-label="Fechar">&times;</button></div>'
			+ '<div class="vo-plugins-note">Plugins usam a API do editor: rodar comandos, ler o documento, criar camadas e exportar. O miniPaint continua MIT, com o credito em Ajuda &gt; Sobre.</div>'
			+ '<div class="vo-plugins-actions">'
			+ '<button type="button" class="vo-plugins-install">Instalar de URL</button>'
			+ '<span class="vo-plugins-status"></span>'
			+ '</div>'
			+ '<div class="vo-plugins-list"></div>'
			+ '</div>';
		document.body.appendChild(panel);
		this.panel = panel;
		this.list = panel.querySelector('.vo-plugins-list');
		this.status = panel.querySelector('.vo-plugins-status');

		panel.querySelector('.vo-panel-close').addEventListener('click', () => this.close());
		panel.addEventListener('click', (event) => {
			if (event.target === panel) {
				this.close();
			}
		});
		panel.querySelector('.vo-plugins-install').addEventListener('click', () => this.install());
	}

	close() {
		this.panel.classList.remove('vo-open');
	}

	render() {
		var manager = app.Plugins;
		var plugins = manager.list();
		this.list.innerHTML = '';
		if (!plugins.length) {
			this.list.innerHTML = '<div class="vo-plugins-empty">Nenhum plugin instalado.</div>';
			return;
		}
		plugins.forEach((plugin) => {
			var enabled = manager.is_enabled(plugin.id);
			var card = document.createElement('div');
			card.className = 'vo-plugin-card' + (enabled ? '' : ' vo-off');
			card.innerHTML = '<div class="vo-plugin-card-head">'
				+ '<span class="vo-plugin-name">' + plugin.name + '</span>'
				+ '<span class="vo-plugin-badge">v' + plugin.version + '</span>'
				+ '</div>'
				+ '<div class="vo-plugin-id">' + plugin.id + '</div>'
				+ '<div class="vo-plugin-desc">' + (plugin.description || '') + '</div>'
				+ '<div class="vo-plugin-card-actions">'
				+ '<button type="button" class="vo-plugin-run">Rodar</button>'
				+ '<label class="vo-plugin-toggle"><input type="checkbox" ' + (enabled ? 'checked' : '') + '> ativo</label>'
				+ '</div>';

			card.querySelector('.vo-plugin-run').addEventListener('click', () => {
				try {
					plugin.run(manager.api());
					this.status.textContent = plugin.name + ' rodou.';
				}
				catch (error) {
					manager.api().notify('Plugin falhou: ' + error.message, 'error');
					this.status.textContent = 'Falhou: ' + error.message;
				}
			});
			card.querySelector('.vo-plugin-toggle input').addEventListener('change', (event) => {
				manager.set_enabled(plugin.id, event.target.checked);
				this.render();
			});
			this.list.appendChild(card);
		});
	}

	install() {
		var manager = app.Plugins;
		var url = window.prompt('Endereco de um arquivo .js que registra o plugin com VulcanPlugins.register({...}). O script roda no seu navegador: instale so o que voce conhece.', '');
		if (!url) {
			return;
		}
		this.status.textContent = 'Instalando...';
		manager.install_from_url(url).then((added) => {
			this.status.textContent = added + ' plugin(s) instalado(s).';
			this.render();
		}).catch((error) => {
			this.status.textContent = 'Falhou: ' + error.message;
			alertify.error('Falhou: ' + error.message);
		});
	}

}

export default Tools_plugins_class;
