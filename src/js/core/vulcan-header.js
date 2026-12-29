/*
 * Observatório do Vulcão — integrated top header behaviour.
 *
 * The editor runs inside the site's tool page (same origin, iframe). This header is the
 * page's only top bar: the site's own header is hidden for tool routes, so the app owns
 * the top of the screen and the dock/waterfalls stay isolated from the app chrome.
 */

import app from './../app.js';
import config from './../config.js';

// tool names in Portuguese: the editor translates menus after the first paint, tool titles stay English
const TOOL_LABELS = {
	select: 'Selecionar',
	selection: 'Retangulo',
	lasso: 'Laco',
	magic_wand: 'Varinha',
	brush: 'Pincel',
	pencil: 'Lapis',
	pick_color: 'Conta-gotas',
	erase: 'Borracha',
	magic_erase: 'Apagar IA',
	fill: 'Balde',
	media: 'Imagem',
	shape: 'Forma',
	line: 'Linha',
	text: 'Texto',
	clone: 'Clonar',
	heal: 'Corrigir',
	blur: 'Desfocar',
	sharpen: 'Nitidez',
	desaturate: 'Tirar cor',
	bulge_pinch: 'Distorcer',
	crop: 'Cortar',
	transform: 'Transformar',
	stamp: 'Carimbo',
	arrow: 'Seta',
	rectangle: 'Retangulo',
	ellipse: 'Elipse',
	triangle: 'Triangulo',
	right_triangle: 'Triang. reto',
	romb: 'Losango',
	parallelogram: 'Paralelogramo',
	trapezoid: 'Trapezio',
	plus: 'Cruz',
	pentagon: 'Pentagono',
	hexagon: 'Hexagono',
	star: 'Estrela',
	heart: 'Coracao',
	cylinder: 'Cilindro',
	human: 'Silhueta',
	tear: 'Gota',
	cog: 'Engrenagem',
	bezier_curve: 'Curva',
	moon: 'Lua',
	callout: 'Balao',
	pie: 'Pizza',
	polygon: 'Poligono',
	gradient: 'Gradiente',
	remove: 'Remover obj.',
	smudge: 'Borrar',
	dodge_burn: 'Sub/superexp.',
	animation: 'Animacao',
};

class Vulcan_header_class {

	constructor() {
		this.el = document.getElementById('vo_header');
	}

	/**
	 * Moves the editor menu bar (Arquivo, Editar, ...) into the top header, macOS style:
	 * the app's menus on the left, the site's identity and navigation on the right.
	 */
	mount_menubar() {
		var nav = document.getElementById('main_menu');
		if (!nav || !this.el) {
			return;
		}
		// phone keeps its own tab dock: there is no room for a menu bar next to the identity
		if (!window.matchMedia('(min-width: 701px)').matches) {
			return;
		}
		this.el.insertBefore(nav, this.el.firstElementChild);
		document.body.classList.add('vo-menubar-in-header');
	}

	init() {
		if (!this.el) {
			return;
		}

		// macOS style: the app menu bar lives inside the site header, site identity moves right
		this.mount_menubar();

		// the site's own header is hidden for tool pages: keep the dock out of the app area
		document.body.classList.add('vo-embedded');

		// while the site page still shows its own header, this one steps aside so there is never
		// a double bar. Once the page drops it (the plan), the app header takes over.
		this.check_parent_header();
		window.setTimeout(() => this.check_parent_header(), 2000);

		var theme_button = document.getElementById('vo_theme');
		if (theme_button) {
			theme_button.addEventListener('click', (event) => {
				event.preventDefault();
				this.toggle_theme();
			});
			this.update_theme_button();
		}

		var help_button = document.getElementById('vo_help');
		if (help_button) {
			help_button.addEventListener('click', (event) => {
				event.preventDefault();
				app.GUI.modules['help/shortcuts'].shortcuts();
			});
		}

		// phone: canvas first. Every new document (open, new, resize, paste) is fitted to the screen,
		// and the view is fitted again when the phone turns.
		// narrow phone, or a phone turned sideways: the screen is short, the document must fit
		var small_screen = window.matchMedia('(max-width: 700px), (pointer: coarse) and (max-height: 520px)').matches;
		if (small_screen) {
			this.watch_document_size();
			window.addEventListener('orientationchange', () => window.setTimeout(() => this.fit_document(), 400));
		}

		// phone: the app's own small-screen bar moves into the header, so the canvas gets the space
		if (window.matchMedia('(max-width: 700px), (pointer: coarse) and (max-height: 520px)').matches) {
			this.setup_phone_chrome();
		}

		var plugins_button = document.getElementById('vo_plugins');
		if (plugins_button) {
			plugins_button.addEventListener('click', (event) => {
				event.preventDefault();
				app.GUI.modules['tools/plugins'].plugins();
			});
		}
	}

	/**
	 * Phone: header carries the actions of the old top strip (tools, menu, undo, panels), a quick
	 * toolbar holds the frequent tools, the tool sheet gets names and groups, and the sheets change
	 * height when their handle is tapped.
	 */
	setup_phone_chrome() {
		document.body.classList.add('vo-phone');

		var wire = (header_id, target_id) => {
			var button = document.getElementById(header_id);
			var target = document.getElementById(target_id);
			if (button && target) {
				button.addEventListener('click', (event) => {
					event.preventDefault();
					target.click();
				});
			}
		};
		wire('vo_undo', 'undo_button');
		wire('vo_panels', 'mobile_menu_button');

		this.add_docks();
		window.setTimeout(() => this.decorate_tools(), 600);
		this.watch_active_tool();
		this.add_sheet_handles();

		// while a sheet is open the floating options pill steps out of the way
		var sheet = document.querySelector('.sidebar_left');
		var panels = document.querySelector('.sidebar_right');
		var sync_sheets = () => {
			var open = (sheet && sheet.classList.contains('active')) || (panels && panels.classList.contains('active'));
			document.body.classList.toggle('vo-sheet-open', !!open);
		};
		if (sheet) {
			new MutationObserver(sync_sheets).observe(sheet, { attributes: true, attributeFilter: ['class'] });
		}
		if (panels) {
			new MutationObserver(sync_sheets).observe(panels, { attributes: true, attributeFilter: ['class'] });
		}
	}

	/**
	 * Two docks: menus on top (Arquivo, Editar, Imagem, Camada, Efeitos, ...) and tool families at
	 * the bottom. The canvas sits between them, with the active tool options right above it.
	 */
	add_docks() {
		this.add_topdock();
		this.add_bottomdock();
	}

	add_topdock() {
		var dock = document.createElement('div');
		dock.className = 'vo-dock vo-topdock';
		dock.id = 'vo_topdock';

		var tools = document.createElement('button');
		tools.type = 'button';
		tools.className = 'vo-tab vo-tab-tools';
		tools.textContent = 'Ferramentas';
		tools.addEventListener('click', () => this.open_tools_sheet(null));
		dock.appendChild(tools);

		// the few menus a phone actually uses, plus "Mais" for the whole list
		['Editar', 'Imagem', 'Camada'].forEach((wanted) => {
			var tab = document.createElement('button');
			tab.type = 'button';
			tab.className = 'vo-tab';
			tab.textContent = wanted;
			tab.addEventListener('click', (event) => {
				event.preventDefault();
				this.close_tools_sheet();
				var links = document.querySelectorAll('#main_menu .menu_bar > li > a');
				for (var i = 0; i < links.length; i++) {
					if (links[i].textContent.trim() === wanted) {
						links[i].click();
						return;
					}
				}
			});
			dock.appendChild(tab);
		});

		var more = document.createElement('button');
		more.type = 'button';
		more.className = 'vo-tab vo-tab-more';
		more.textContent = 'Mais';
		more.addEventListener('click', (event) => {
			event.preventDefault();
			this.close_tools_sheet();
			var button = document.getElementById('main_menu_button');
			if (button) {
				button.click();
			}
		});
		dock.appendChild(more);
		document.body.appendChild(dock);
	}

	/**
	 * Options pill: carries the name of the active tool, so the controls have a subject.
	 */
	watch_active_tool() {
		var rail = document.querySelector('.sidebar_left');
		var pill = document.getElementById('action_attributes');
		if (!rail || !pill) {
			return;
		}
		var sync = () => {
			var active = rail.querySelector('.item.active');
			var label = '';
			if (active) {
				var name = active.querySelector('.vo-tool-name');
				label = (name && name.textContent) || active.id || '';
			}
			if (label) {
				pill.dataset.tool = label;
			}
			else {
				delete pill.dataset.tool;
			}
			// a tool without controls leaves an empty pill: keep it out of the way
			var empty = !Array.prototype.some.call(pill.querySelectorAll('.item'), (el) => el.offsetParent !== null);
			pill.classList.toggle('vo-empty-pill', empty);
			var bar = pill.closest('.submenu');
			if (bar) {
				bar.classList.toggle('vo-empty-pill', empty);
			}
		};
		new MutationObserver(sync).observe(rail, { subtree: true, attributes: true, attributeFilter: ['class'] });
		window.setInterval(sync, 800);
		sync();
	}

	close_tools_sheet() {
		var sheet = document.querySelector('.sidebar_left');
		var button = document.getElementById('left_mobile_menu_button');
		if (sheet && sheet.classList.contains('active') && button) {
			button.click();
		}
	}

	add_bottomdock() {
		var families = [
			{ key: 'Selecionar', icon: 'select' },
			{ key: 'Pintar', icon: 'brush' },
			{ key: 'Desenhar', icon: 'text' },
			{ key: 'Retocar', icon: 'clone' },
			{ key: 'Ajustar', icon: 'crop' },
		];
		var dock = document.createElement('div');
		dock.className = 'vo-dock vo-bottomdock';
		dock.id = 'vo_bottomdock';
		families.forEach((family) => {
			var button = document.createElement('button');
			button.type = 'button';
			button.className = 'vo-family';
			button.dataset.family = family.key;
			button.style.setProperty('--vo-icon', 'url(images/icons/' + family.icon + '.svg)');
			button.innerHTML = '<span class="vo-family-icon"></span><span class="vo-family-name">' + family.key + '</span>';
			button.addEventListener('click', () => this.open_tools_sheet(family.key));
			dock.appendChild(button);
		});
		document.body.appendChild(dock);
	}

	open_tools_sheet(family) {
		this.decorate_tools();
		var sheet = document.querySelector('.sidebar_left');
		if (sheet) {
			var header = sheet.querySelector('.vo-sheet-head');
			if (!header) {
				header = document.createElement('div');
				header.className = 'vo-sheet-head';
				header.innerHTML = '<span class="vo-sheet-title"></span>'
					+ '<button type="button" class="vo-sheet-close" aria-label="Fechar">&times;</button>';
				header.querySelector('.vo-sheet-close').addEventListener('click', () => this.close_tools_sheet());
				sheet.insertBefore(header, sheet.firstChild);
			}
			header.querySelector('.vo-sheet-title').textContent = family ? family : 'Ferramentas';
			sheet.dataset.filter = family || '';
			Array.prototype.forEach.call(sheet.querySelectorAll('.item'), (item) => {
				var groups = item.dataset.groups || '';
				item.classList.toggle('vo-filtered-out', !!family && groups.indexOf(family) === -1);
			});
			// a heading with nothing under it (tools the app hides for the active tool) is noise
			Array.prototype.forEach.call(sheet.querySelectorAll('.vo-tool-group'), (heading) => {
				var visible = 0;
				var node = heading.nextElementSibling;
				while (node && !node.classList.contains('vo-tool-group')) {
					if (node.classList.contains('item') && !node.classList.contains('vo-filtered-out') && node.offsetParent !== null) {
						visible++;
					}
					node = node.nextElementSibling;
				}
				heading.classList.toggle('vo-empty', visible < 2);
			});
			Array.prototype.forEach.call(sheet.querySelectorAll('.vo-tool-group'), (heading) => {
				// the sheet title already says the family name: do not repeat it as a heading
				var same_as_title = !!family && heading.textContent === family;
				heading.classList.toggle('vo-filtered-out', !!family && (heading.dataset.family !== family || same_as_title));
			});
		}
		var toggle = document.getElementById('left_mobile_menu_button');
		var is_open = sheet && sheet.classList.contains('active');
		if (!is_open && toggle) {
			toggle.click();
		}
		Array.prototype.forEach.call(document.querySelectorAll('.vo-family'), (button) => {
			button.classList.toggle('vo-on', !!family && button.dataset.family === family);
		});
	}

	/**
	 * Tool sheet: a name under every icon and a small group heading before each family.
	 */
	decorate_tools() {
		// family: which dock item opens the sheet; title: the heading inside it
		var groups = [
			{ family: 'Selecionar', title: 'Selecionar', tools: ['select', 'selection', 'lasso', 'magic_wand'] },
			{ family: 'Pintar', title: 'Pintar', tools: ['brush', 'pencil', 'pick_color', 'erase', 'magic_erase', 'fill'] },
			{ family: 'Desenhar', title: 'Desenhar', tools: ['shape', 'line', 'text', 'media', 'stamp', 'gradient'] },
			{ family: 'Desenhar', title: 'Formas', tools: ['arrow', 'rectangle', 'ellipse', 'triangle', 'right_triangle', 'romb', 'parallelogram', 'trapezoid', 'plus', 'pentagon', 'hexagon', 'star', 'heart', 'cylinder', 'human', 'tear', 'cog', 'bezier_curve', 'moon', 'callout', 'pie', 'polygon'] },
			{ family: 'Retocar', title: 'Retocar', tools: ['clone', 'heal', 'blur', 'sharpen', 'desaturate', 'bulge_pinch', 'remove', 'smudge', 'dodge_burn'] },
			{ family: 'Ajustar', title: 'Ajustar', tools: ['crop', 'transform', 'animation'] },
		];
		var rail = document.querySelector('.sidebar_left');
		if (!rail) {
			return;
		}
		var items = Array.prototype.slice.call(rail.querySelectorAll('.item'));
		if (!items.length) {
			return;
		}
		groups.forEach((group) => {
			var first = items.find((item) => group.tools.indexOf(item.id) !== -1);
			if (first && !rail.querySelector('.vo-tool-group[data-group="' + group.title + '"]')) {
				var heading = document.createElement('div');
				heading.className = 'vo-tool-group';
				heading.dataset.group = group.title;
				heading.dataset.family = group.family;
				heading.textContent = group.title;
				rail.insertBefore(heading, first);
			}
		});
		// the sidebar order is not the family order (shape variants sit in the middle of it):
		// move every item under its own heading so a heading never labels the wrong cards
		groups.forEach((group) => {
			var heading = rail.querySelector('.vo-tool-group[data-group="' + group.title + '"]');
			if (!heading) {
				return;
			}
			var anchor = heading;
			group.tools.forEach((id) => {
				var item = rail.querySelector(':scope > #' + id);
				if (item && anchor.nextElementSibling !== item) {
					anchor.after(item);
				}
				if (item) {
					anchor = item;
				}
			});
		});
		items.forEach((item) => {
			var owner = groups.find((group) => group.tools.indexOf(item.id) !== -1);
			// no "Todas" in the dock: a tool that is not listed above still lands in the last family
			item.dataset.groups = owner ? owner.family : groups[groups.length - 1].family;
			if (item.querySelector('.vo-tool-name')) {
				return;
			}
			var title = TOOL_LABELS[item.id]
				|| (item.getAttribute('title') || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
			if (!title) {
				return;
			}
			var label = document.createElement('span');
			label.className = 'vo-tool-name';
			label.textContent = title;
			item.appendChild(label);
		});
	}

	/**
	 * Tap the handle of a sheet to cycle its height.
	 */
	add_sheet_handles() {
		['.sidebar_left', '.sidebar_right'].forEach((selector) => {
			var sheet = document.querySelector(selector);
			if (!sheet || sheet.querySelector('.vo-sheet-handle')) {
				return;
			}
			var handle = document.createElement('div');
			handle.className = 'vo-sheet-handle';
			handle.addEventListener('click', () => {
				var sizes = ['', 'vo-h-tall', 'vo-h-full'];
				var next = sizes[(sizes.indexOf(sheet.dataset.size || '') + 1) % sizes.length];
				sheet.dataset.size = next;
				sheet.classList.remove('vo-h-tall', 'vo-h-full');
				if (next) {
					sheet.classList.add(next);
				}
			});
			sheet.insertBefore(handle, sheet.firstChild);
		});
	}

	/**
	 * Phone: fit the document to the screen whenever its size changes, so an opened photo is
	 * never cropped. Cheap check, the document size is two numbers on config.
	 */
	watch_document_size() {
		var last = config.WIDTH + 'x' + config.HEIGHT;
		window.setInterval(() => {
			var now = config.WIDTH + 'x' + config.HEIGHT;
			if (now !== last) {
				last = now;
				window.setTimeout(() => this.fit_document(), 120);
			}
		}, 500);
		window.setTimeout(() => this.fit_document(), 400);
	}

	fit_document() {
		try {
			app.GUI.modules['view/zoom'].auto();
		}
		catch (e) {
			// zoom module not ready: the next size change will fit again
		}
	}

	/**
	 * True when the page around the editor already shows the site header.
	 */
	check_parent_header() {
		var has_site_header = false;
		try {
			if (window.parent && window.parent !== window) {
				var parent_header = window.parent.document.querySelector('header.vh, header.vh-bar, header.site-header');
				if (parent_header) {
					var box = parent_header.getBoundingClientRect();
					has_site_header = box.height > 20;
				}
			}
		}
		catch (e) {
			// cross origin parent: the editor can not see it, keep its own header
			has_site_header = false;
		}
		document.body.classList.toggle('vo-site-header', has_site_header);
		return has_site_header;
	}

	/**
	 * Vulcanic (dark AMOLED) <-> light. Everything else in the theme list stays reachable
	 * from Tools > Settings.
	 */
	toggle_theme() {
		var current = this.get_theme();
		var next = (current === 'light') ? 'vulcan' : 'light';
		app.GUI.change_theme(next);
		app.GUI.modules['tools/settings'].save_setting('theme', next);
		this.update_theme_button();
	}

	get_theme() {
		var match = document.body.className.match(/theme-([a-z]+)/);
		return match ? match[1] : config.themes[0];
	}

	update_theme_button() {
		var button = document.getElementById('vo_theme');
		if (!button) {
			return;
		}
		var light = this.get_theme() === 'light';
		button.setAttribute('title', light ? 'Tema escuro (Vulcanic)' : 'Tema claro');
		button.setAttribute('aria-label', button.getAttribute('title'));
		var sun = button.querySelector('.vo-i-sun');
		var moon = button.querySelector('.vo-i-moon');
		if (sun) {
			sun.classList.toggle('hidden', !light);
		}
		if (moon) {
			moon.classList.toggle('hidden', light);
		}
	}
}

export default Vulcan_header_class;
