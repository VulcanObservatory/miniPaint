import app from './../../app.js';
import config from './../../config.js';
import alertify from './../../../../node_modules/alertifyjs/build/alertify.min.js';

/**
 * Assets: one panel for open asset libraries.
 *
 * Every source is a small adapter with search(query) -> items. Each item carries its own license and
 * credit line, because the libraries differ: Iconify per icon set, Openverse per work, OpenMoji
 * CC BY-SA, Wikimedia Commons per file. Items whose license asks for nothing are marked free, so the
 * panel can filter "no credit required".
 */

const CREDIT_FREE = ['cc0', 'pdm', 'public domain', 'mit', 'apache', 'bsd', 'ofl', 'isc', 'unlicense'];

function license_is_free(license) {
	var value = String(license || '').toLowerCase();
	return CREDIT_FREE.some((key) => value.indexOf(key) !== -1);
}


/**
 * Ranking helpers.
 *
 * The libraries rank badly for Portuguese queries: Iconify answers "gato" with Elgato hardware,
 * OpenMoji answers it with "Netscape Navigator" (Navi-gato-r), and the art sources have no idea
 * what "gato" means. So the panel does its own ranking: the query is translated to English when the
 * library indexes English titles, and a hit on the whole word beats a hit inside a longer word.
 */

const PT_EN = {
	'gato': 'cat', 'gatinho': 'kitten', 'cachorro': 'dog', 'cao': 'dog', 'cavalo': 'horse',
	'passaro': 'bird', 'peixe': 'fish', 'flor': 'flower', 'arvore': 'tree', 'folha': 'leaf',
	'planta': 'plant', 'casa': 'house', 'predio': 'building', 'carro': 'car', 'moto': 'motorcycle',
	'bicicleta': 'bicycle', 'aviao': 'airplane', 'barco': 'boat', 'trem': 'train', 'onibus': 'bus',
	'sol': 'sun', 'lua': 'moon', 'estrela': 'star', 'nuvem': 'cloud', 'chuva': 'rain',
	'neve': 'snow', 'montanha': 'mountain', 'mar': 'sea', 'praia': 'beach', 'cidade': 'city',
	'pessoa': 'person', 'mulher': 'woman', 'homem': 'man', 'crianca': 'child', 'comida': 'food',
	'cafe': 'coffee', 'bolo': 'cake', 'pao': 'bread', 'fruta': 'fruit', 'maca': 'apple',
	'coracao': 'heart', 'mao': 'hand', 'olho': 'eye', 'rosto': 'face', 'fogo': 'fire',
	'agua': 'water', 'dinheiro': 'money', 'telefone': 'phone', 'computador': 'computer',
	'livro': 'book', 'musica': 'music', 'filme': 'movie', 'jogo': 'game', 'ferramenta': 'tool',
	'chave': 'key', 'cadeado': 'lock', 'relogio': 'clock', 'presente': 'gift', 'festa': 'party',
	'trabalho': 'work', 'escola': 'school', 'hospital': 'hospital', 'nave': 'ship',
	'espada': 'sword', 'escudo': 'shield', 'seta': 'arrow', 'mapa': 'map', 'camera': 'camera',
};

function normalize_text(value) {
	return String(value || '')
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[_-]+/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

function translate_term(term) {
	var key = normalize_text(term);
	if (PT_EN[key]) {
		return PT_EN[key];
	}
	if (key.length > 3 && PT_EN[key.slice(0, -1)]) {
		return PT_EN[key.slice(0, -1)];
	}
	return '';
}

/** Query plus its English translation when the query is Portuguese. */
function search_terms(query) {
	var terms = [query];
	var words = normalize_text(query).split(' ');
	var translated = words.map((word) => translate_term(word) || word).join(' ');
	if (translated !== normalize_text(query)) {
		terms.push(translated);
	}
	return terms;
}

/**
 * Higher is better. Whole-word matches outrank matches inside a longer word, so "gato" beats
 * "elgato" and "fugato"; a title that is exactly the query beats everything.
 */
function score_item(item, terms) {
	var title = normalize_text(item.title);
	var haystack = normalize_text((item.title || '') + ' ' + (item.tags || '') + ' ' + (item.keywords || ''));
	var best = 0;
	terms.forEach((term, index) => {
		var needle = normalize_text(term);
		if (!needle) {
			return;
		}
		// The query the user typed wins over its translation: a photo called "Gato" is a better
		// answer to "gato" than an artwork called "Cat".
		var bonus = index === 0 ? 25 : 0;
		var words = title.split(' ');
		var score = 0;
		if (title === needle) {
			score = 120;
		} else if (words.indexOf(needle) !== -1) {
			score = 100;
		} else if (words.some((word) => word.indexOf(needle) === 0)) {
			score = 70;
		} else if (title.indexOf(needle) === 0) {
			score = 65;
		} else if (words.some((word) => word.indexOf(needle) !== -1)) {
			score = 20;
		} else if (haystack.indexOf(needle) !== -1) {
			score = 10;
		}
		score += score ? bonus : 0;
		if (score > best) {
			best = score;
		}
	});
	return best;
}

const SOURCES = [
	{
		key: 'iconify',
		title: 'Iconify',
		note: 'icones de sets open source, licenca por set',
		async search(query, limit) {
			var res = await fetch('https://api.iconify.design/search?query=' + encodeURIComponent(query) + '&limit=' + limit);
			var data = await res.json();
			var icons = data.icons || [];
			var prefixes = [];
			icons.forEach((name) => {
				var prefix = name.split(':')[0];
				if (prefixes.indexOf(prefix) === -1) {
					prefixes.push(prefix);
				}
			});
			var licenses = await Assets_browser_class.collection_licenses();
			return icons.map((name) => {
				var parts = name.split(':');
				var info = licenses[parts[0]] || {};
				var license = info.spdx || info.title || 'unknown';
				return {
					source: 'Iconify',
					title: parts[1].replace(/-/g, ' '),
					thumb: 'https://api.iconify.design/' + parts[0] + '/' + parts[1] + '.svg?height=96',
					full: 'https://api.iconify.design/' + parts[0] + '/' + parts[1] + '.svg?height=1024',
					license: license,
					credit: (info.name || parts[0]) + ' (' + license + ') via Iconify',
					credit_free: license_is_free(license),
				};
			});
		},
	},
	{
		key: 'openmoji',
		title: 'OpenMoji',
		note: 'emoji, CC BY-SA 4.0',
		async search(query, limit) {
			var all = await Assets_browser_class.openmoji_data();
			var needle = query.toLowerCase();
			var hits = all.filter((emoji) => {
				var hay = ((emoji.annotation || '') + ' ' + (emoji.tags || '') + ' ' + (emoji.group || '')).toLowerCase();
				return hay.indexOf(needle) !== -1;
			}).slice(0, limit);
			return hits.map((emoji) => ({
				source: 'OpenMoji',
				title: emoji.annotation || emoji.hexcode,
				thumb: 'https://cdn.jsdelivr.net/npm/openmoji@15.0.0/color/svg/' + emoji.hexcode + '.svg',
				full: 'https://cdn.jsdelivr.net/npm/openmoji@15.0.0/color/svg/' + emoji.hexcode + '.svg',
				license: 'CC BY-SA 4.0',
				credit: 'OpenMoji ' + emoji.hexcode + ' (CC BY-SA 4.0) openmoji.org',
				credit_free: false,
			}));
		},
	},
	{
		key: 'openverse',
		title: 'Openverse',
		note: 'fotos e arte, licenca por obra',
		async search(query, limit) {
			var res = await fetch('https://api.openverse.org/v1/images/?q=' + encodeURIComponent(query) + '&page_size=' + limit);
			var data = await res.json();
			return (data.results || []).map((item) => ({
				source: 'Openverse',
				title: item.title || 'imagem',
				thumb: item.thumbnail || item.url,
				full: item.url,
				license: String(item.license || '').toUpperCase() + ' ' + (item.license_version || ''),
				credit: (item.creator || 'autor desconhecido') + ' / ' + (item.license || '') + ' via ' + (item.source || 'Openverse'),
				credit_free: license_is_free(item.license),
			}));
		},
	},
	{
		key: 'commons',
		title: 'Commons',
		note: 'Wikimedia Commons, licenca por arquivo',
		async search(query, limit) {
			var url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*'
				+ '&generator=search&gsrnamespace=6&gsrlimit=' + limit
				+ '&gsrsearch=' + encodeURIComponent(query)
				+ '&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=240';
			var res = await fetch(url);
			var data = await res.json();
			var pages = data.query && data.query.pages ? Object.keys(data.query.pages).map((key) => data.query.pages[key]) : [];
			return pages.map((page) => {
				var info = (page.imageinfo || [])[0] || {};
				var meta = info.extmetadata || {};
				var license = (meta.LicenseShortName && meta.LicenseShortName.value) || 'unknown';
				var artist = String((meta.Artist && meta.Artist.value) || '').replace(/<[^>]*>/g, '').trim();
				return {
					source: 'Commons',
					title: page.title.replace(/^File:/, ''),
					thumb: info.thumburl || info.url,
					full: info.url,
					license: license,
					credit: (artist || 'autor desconhecido') + ' / ' + license + ' via Wikimedia Commons',
					credit_free: license_is_free(license),
				};
			});
		},
	},
	{
		key: 'cleveland',
			title: 'Cleveland',
		note: 'Cleveland Museum of Art, CC0 no open access',
		async search(query, limit) {
			var res = await fetch('https://openaccess-api.clevelandart.org/api/artworks/?q=' + encodeURIComponent(query)
				+ '&limit=' + limit + '&has_image=1');
			var data = await res.json();
			return (data.data || []).filter((item) => item.images && (item.images.web || item.images.print)).map((item) => {
				var image = item.images.print || item.images.web;
				var credit_free = String(item.share_license_status || '').toUpperCase() === 'CC0';
				return {
					source: 'Cleveland',
					title: item.title,
					thumb: image.url,
					full: image.url,
					license: item.share_license_status || 'unknown',
					credit: (item.creators && item.creators[0] && item.creators[0].description) || 'autor desconhecido',
					credit_free: credit_free,
				};
			});
		},
	},
	{
		key: 'nasa',
			title: 'NASA',
		note: 'NASA Images, credito a NASA',
		async search(query, limit) {
			var res = await fetch('https://images-api.nasa.gov/search?q=' + encodeURIComponent(query) + '&media_type=image');
			var data = await res.json();
			var items = (data.collection && data.collection.items) || [];
			return items.slice(0, limit).map((item) => {
				var info = item.data[0] || {};
				var preview = (item.links || []).find((link) => link.rel === 'alternate') || {};
				return {
					source: 'NASA',
					title: info.title || info.nasa_id,
					thumb: preview.href,
					full: preview.href,
					license: 'NASA media',
					credit: 'NASA' + (info.secondary_creator ? ' / ' + info.secondary_creator : '') + ' (' + (info.nasa_id || '') + ')',
					credit_free: false,
				};
			});
		},
	},
	{
		key: 'met',
			title: 'The Met',
		note: 'Met Museum, dominio publico por objeto',
		async search(query, limit) {
			var search = await fetch('https://collectionapi.metmuseum.org/public/collection/v1.1/search?q=' + encodeURIComponent(query));
			var found = await search.json();
			var ids = (found.objectIDs || []).slice(0, Math.min(limit, 12));
			var objects = await Promise.all(ids.map((id) => fetch('https://collectionapi.metmuseum.org/public/collection/v1/objects/' + id)
				.then((res) => res.json())
				.catch(() => null)));
			return objects.filter((object) => object && object.primaryImageSmall).map((object) => ({
				source: 'The Met',
				title: object.title,
				thumb: object.primaryImageSmall,
				full: object.primaryImage || object.primaryImageSmall,
				license: object.isPublicDomain ? 'Public Domain' : 'ver termos',
				credit: (object.artistDisplayName || 'autor desconhecido') + ' / The Met',
				credit_free: !!object.isPublicDomain,
			}));
		},
	},
];

class Assets_browser_class {

	constructor() {
		this.limit = 24;
		this.active = 'all';
		this.free_only = false;
		this.items = [];
	}

	static async collection_licenses() {
		if (!Assets_browser_class._licenses) {
			Assets_browser_class._licenses = {};
			try {
				var res = await fetch('https://api.iconify.design/collections');
				var data = await res.json();
				Object.keys(data).forEach((prefix) => {
					var info = data[prefix] || {};
					var license = info.license || {};
					Assets_browser_class._licenses[prefix] = {
						name: info.name,
						title: license.title,
						spdx: license.spdx,
					};
				});
			}
			catch (e) {
				Assets_browser_class._licenses = {};
			}
		}
		return Assets_browser_class._licenses;
	}

	static async openmoji_data() {
		if (!Assets_browser_class._openmoji) {
			var res = await fetch('https://cdn.jsdelivr.net/npm/openmoji@15.0.0/data/openmoji.json');
			Assets_browser_class._openmoji = await res.json();
		}
		return Assets_browser_class._openmoji;
	}

	assets() {
		// default is the docked side panel; the big window stays one click away
		this.open(this.mode || 'dock');
	}

	open(mode) {
		this.build();
		var docked = mode !== 'modal';
		this.mode = docked ? 'dock' : 'modal';
		this.panel.classList.add('vo-open');
		this.panel.classList.toggle('vo-docked', docked);
		this.panel.classList.toggle('vo-modal', !docked);
		document.body.classList.toggle('vo-assets-docked', docked);
		if (this.mode_button) {
			this.mode_button.title = docked ? 'Ver em janela grande' : 'Fixar na lateral';
			this.mode_button.innerHTML = docked ? '&#10530;' : '&#10531;';
		}
		this.input.focus();
	}

	build() {
		if (this.panel) {
			return;
		}
		var panel = document.createElement('div');
		panel.className = 'vo-assets';
		panel.innerHTML = ''
			+ '<div class="vo-assets-panel">'
			+ '<div class="vo-assets-head"><span class="vo-assets-title">Assets</span>'
			+ '<span class="vo-assets-actions">'
			+ '<button type="button" class="vo-assets-mode" title="Ver em janela grande" aria-label="Ver em janela grande">'
			+ '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
			+ '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg></button>'
			+ '<button type="button" class="vo-assets-close" aria-label="Fechar">'
			+ '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">'
			+ '<path d="M6 6l12 12M18 6L6 18"/></svg></button>'
			+ '</span></div>'
			+ '<div class="vo-assets-tabs"></div>'
			+ '<div class="vo-assets-controls">'
			+ '<input type="search" class="vo-assets-search" placeholder="Buscar icones, emojis, fotos...">'
			+ '<label class="vo-assets-toggle"><input type="checkbox" class="vo-assets-free"> sem credito obrigatorio</label>'
			+ '</div>'
			+ '<div class="vo-assets-status"></div>'
			+ '<div class="vo-assets-grid"></div>'
			+ '</div>';
		// inside the app grid: docked mode takes its own column, modal mode goes fixed
		(document.querySelector('.wrapper') || document.body).appendChild(panel);
		this.panel = panel;
		this.grid = panel.querySelector('.vo-assets-grid');
		this.status = panel.querySelector('.vo-assets-status');
		this.input = panel.querySelector('.vo-assets-search');

		var tabs = panel.querySelector('.vo-assets-tabs');
		var tab_list = [{ key: 'all', title: 'Todos' }];
		SOURCES.forEach((source) => tab_list.push({ key: source.key, title: source.title }));
		tab_list.forEach((tab) => {
			var button = document.createElement('button');
			button.type = 'button';
			button.className = 'vo-assets-tab';
			button.dataset.key = tab.key;
			button.textContent = tab.title;
			button.addEventListener('click', () => {
				this.active = tab.key;
				this.sync_tabs();
				if (this.input.value.trim()) {
					this.search(this.input.value.trim());
				}
			});
			tabs.appendChild(button);
		});
		this.sync_tabs();

		this.setup_drop();
		this.mode_button = panel.querySelector('.vo-assets-mode');
		this.mode_button.addEventListener('click', () => this.open(this.mode === 'dock' ? 'modal' : 'dock'));
		panel.querySelector('.vo-assets-close').addEventListener('click', () => this.close());
		panel.addEventListener('click', (event) => {
			if (event.target === panel) {
				this.close();
			}
		});
		panel.querySelector('.vo-assets-free').addEventListener('change', (event) => {
			this.free_only = event.target.checked;
			this.render();
		});
		var timer = null;
		this.input.addEventListener('input', () => {
			window.clearTimeout(timer);
			timer = window.setTimeout(() => {
				var query = this.input.value.trim();
				if (query.length > 1) {
					this.search(query);
				}
			}, 420);
		});
		this.input.addEventListener('keydown', (event) => {
			if (event.key === 'Enter') {
				event.preventDefault();
				this.search(this.input.value.trim());
			}
		});
	}

	sync_tabs() {
		Array.prototype.forEach.call(this.panel.querySelectorAll('.vo-assets-tab'), (button) => {
			button.classList.toggle('vo-on', button.dataset.key === this.active);
		});
	}

	close() {
		this.panel.classList.remove('vo-open');
		this.panel.classList.remove('vo-docked');
		document.body.classList.remove('vo-assets-docked');
	}

	async search(query) {
		if (!query) {
			return;
		}
		var sources = this.active === 'all' ? SOURCES : SOURCES.filter((source) => source.key === this.active);
		this.status.textContent = 'Buscando em ' + sources.map((source) => source.title).join(', ') + '...';
		this.grid.innerHTML = '';
		var self = this;
		var failed = [];
		var terms = search_terms(query);
		var results = await Promise.all(sources.map(async (source) => {
			var list = [];
			try {
				list = await source.search(query, self.limit);
			}
			catch (error) {
				failed.push(source.title);
				return [];
			}
			// The libraries index English titles, so a Portuguese query gets a second pass translated.
			var strong = list.filter((item) => score_item(item, terms) >= 60).length;
			if (terms.length > 1 && strong < 6) {
				try {
					var extra = await source.search(terms[1], self.limit);
					list = list.concat(extra);
				}
				catch (error) {
					// The translated pass is a bonus; the original answer still stands.
				}
			}
			return list;
		}));
		this.items = [];
		var seen = {};
		results.forEach((list) => {
			list.forEach((item) => {
				var key = item.source + '|' + normalize_text(item.title) + '|' + item.thumb;
				if (!seen[key]) {
					seen[key] = true;
					item.score = score_item(item, terms);
					self.items.push(item);
				}
			});
		});
		// Exact and whole-word name matches first, across every source; zero-score filler last.
		this.items.sort((a, b) => (b.score - a.score));
		this.status.textContent = this.items.length + ' resultados para "' + query + '"  ·  verde = sem credito obrigatorio'
			+ (failed.length ? '  ·  sem resposta agora: ' + failed.join(', ') : '');
		this.render();
	}

	render() {
		this.grid.innerHTML = '';
		var items = this.free_only ? this.items.filter((item) => item.credit_free) : this.items;
		if (!items.length) {
			this.grid.innerHTML = '<div class="vo-assets-empty">Nada encontrado.</div>';
			return;
		}
		items.forEach((item) => {
			var card = document.createElement('button');
			card.type = 'button';
			card.className = 'vo-asset';
			card.title = item.credit;
			// line-art icons are drawn black and need the theme's icon filter to show on the dark tile;
			// photos and emoji must keep their real colors
			var icon = /\.svg(\?|$)/i.test(item.thumb) ? ' class="vo-asset-icon"' : '';
			card.innerHTML = '<span class="vo-asset-thumb"><img loading="lazy"' + icon + ' src="' + item.thumb + '" alt=""></span>'
				+ '<span class="vo-asset-meta"><span class="vo-asset-name">' + item.title + '</span>'
				+ '<span class="vo-asset-license' + (item.credit_free ? ' vo-free' : '') + '">' + item.license + '</span></span>';
			// A thumb that fails (source down, rate limit) leaves a readable card instead of a blank box.
			var img = card.querySelector('img');
			if (img) {
				img.addEventListener('error', () => {
					var thumb = card.querySelector('.vo-asset-thumb');
					thumb.innerHTML = '<span class="vo-asset-fallback">' + String(item.title || '?').slice(0, 1).toUpperCase() + '</span>';
					card.title = item.credit + ' (imagem indisponivel agora)';
				});
			}
			card.draggable = true;
			card.addEventListener('dragstart', (event) => {
				this.drag_item = item;
				if (event.dataTransfer) {
					event.dataTransfer.effectAllowed = 'copy';
					event.dataTransfer.setData('text/plain', item.title || 'asset');
				}
			});
			card.addEventListener('dragend', () => {
				this.drag_item = null;
				this.hide_ghost();
			});
			card.addEventListener('click', () => this.insert(item, card));
			this.grid.appendChild(card);
		});
	}


	/**
	 * Drag an asset onto the canvas: it lands where it was released, sized to the canvas, as a new
	 * layer. A ghost follows the cursor so the drop point is visible before letting go.
	 */
	setup_drop() {
		if (this.drop_ready) {
			return;
		}
		var target = document.getElementById('canvas_wrapper') || document.getElementById('canvas_minipaint');
		if (!target) {
			return;
		}
		this.drop_ready = true;
		target.addEventListener('dragover', (event) => {
			if (!this.drag_item) {
				return;
			}
			event.preventDefault();
			if (event.dataTransfer) {
				event.dataTransfer.dropEffect = 'copy';
			}
			this.move_ghost(event.clientX, event.clientY);
		});
		target.addEventListener('dragleave', () => this.hide_ghost());
		target.addEventListener('drop', (event) => {
			if (!this.drag_item) {
				return;
			}
			event.preventDefault();
			var item = this.drag_item;
			var point = this.canvas_point(event.clientX, event.clientY);
			this.hide_ghost();
			this.drag_item = null;
			this.insert(item, null, point);
		});
	}

	/** screen point -> image pixel */
	canvas_point(client_x, client_y) {
		var el = document.getElementById('canvas_minipaint');
		var rect = el.getBoundingClientRect();
		var scale_x = config.WIDTH / rect.width;
		var scale_y = config.HEIGHT / rect.height;
		return {
			x: Math.max(0, Math.min(config.WIDTH, (client_x - rect.left) * scale_x)),
			y: Math.max(0, Math.min(config.HEIGHT, (client_y - rect.top) * scale_y)),
		};
	}

	move_ghost(client_x, client_y) {
		if (!this.ghost) {
			this.ghost = document.createElement('div');
			this.ghost.className = 'vo-asset-ghost';
			document.body.appendChild(this.ghost);
		}
		var el = document.getElementById('canvas_minipaint');
		var rect = el.getBoundingClientRect();
		var side = Math.max(64, Math.round(Math.max(rect.width, rect.height) * 0.35));
		this.ghost.style.width = side + 'px';
		this.ghost.style.height = side + 'px';
		this.ghost.style.left = (client_x - side / 2) + 'px';
		this.ghost.style.top = (client_y - side / 2) + 'px';
		this.ghost.style.backgroundImage = 'url("' + this.drag_item.thumb + '")';
		this.ghost.classList.add('vo-on');
	}

	hide_ghost() {
		if (this.ghost) {
			this.ghost.classList.remove('vo-on');
		}
	}

	async insert(item, card, drop) {
		if (card && card.classList) {
			card.classList.add('vo-busy');
		}
		try {
			// dropped assets are sized to the canvas, not dumped at native resolution
			var max_side = drop ? Math.max(96, Math.round(Math.max(config.WIDTH, config.HEIGHT) * 0.45)) : this.max_side(item);
			var canvas = await this.to_canvas(item.full, max_side);
			var x = drop ? Math.round(drop.x - canvas.width / 2) : Math.round((config.WIDTH - canvas.width) / 2);
			var y = drop ? Math.round(drop.y - canvas.height / 2) : Math.round((config.HEIGHT - canvas.height) / 2);
			var params = {
				name: item.source.toLowerCase() + '-' + item.title.slice(0, 24) + '.png',
				x: x,
				y: y,
				width: canvas.width,
				height: canvas.height,
				width_original: canvas.width,
				height_original: canvas.height,
				type: 'image',
				data: canvas,
			};
			app.State.do_action(new app.Actions.Insert_layer_action(params, false));
			alertify.success('Asset inserido. Credito: ' + item.credit);
			if (this.mode !== 'dock') {
				this.close();
			}
		}
		catch (e) {
			alertify.error('Nao foi possivel carregar este asset.');
		}
		if (card && card.classList) {
			card.classList.remove('vo-busy');
		}
	}

	/**
	 * Loads an asset as a canvas. An <img> is used instead of createImageBitmap: several libraries
	 * serve SVG, and browsers do not decode SVG blobs in createImageBitmap.
	 */
	/**
	 * Icons and emoji arrive at 512-1024 px and would cover the whole document: they start at about a
	 * third of the smaller side. Photos keep the document size as their limit.
	 */
	max_side(item) {
		var limit = Math.max(config.WIDTH, config.HEIGHT);
		if (item.source === 'Iconify' || item.source === 'OpenMoji') {
			return Math.round(Math.min(config.WIDTH, config.HEIGHT) * 0.35);
		}
		return limit;
	}

	async to_canvas(url, max_side) {
		var res = await fetch(url, { mode: 'cors' });
		if (!res.ok) {
			throw new Error('http ' + res.status);
		}
		var blob = await res.blob();
		var object_url = URL.createObjectURL(blob);
		try {
			var image = await new Promise((resolve, reject) => {
				var img = new Image();
				img.onload = () => resolve(img);
				img.onerror = () => reject(new Error('decode failed'));
				img.src = object_url;
			});
			var width = image.naturalWidth || 512;
			var height = image.naturalHeight || 512;
			var scale = Math.min(1, max_side / width, max_side / height);
			var canvas = document.createElement('canvas');
			canvas.width = Math.max(1, Math.round(width * scale));
			canvas.height = Math.max(1, Math.round(height * scale));
			var ctx = canvas.getContext('2d');
			ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
			return canvas;
		}
		finally {
			URL.revokeObjectURL(object_url);
		}
	}

}

export default Assets_browser_class;

//the board's library reuses these adapters instead of inventing a local catalogue
export { SOURCES };
