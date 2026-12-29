/**
 * Vulcanic Editor - shell
 *
 * The product is one editor with two modes: a raster mode (the miniPaint engine,
 * layers and brushes) and a board mode (vector board, Excalidraw). Both modes read
 * and write the same document, so the shell owns the mode choice and nothing else:
 * it draws the opening screen, keeps the choice, and flips the body class the rest
 * of the app reads.
 *
 * The board itself is not wired yet; until the bridge lands, board mode shows an
 * honest placeholder instead of pretending to work.
 */
class Vulcan_editor_shell_class {

	constructor() {
		this.storage_key = 'vulcan_editor_mode';
		//short names for the header switch; the start screen spells them out
		this.modes = {
			raster: 'Raster',
			board: 'Board',
		};
		this.full_names = {
			raster: 'Photoshop-like',
			board: 'Board',
		};
		this.mode = null;
		this.launcher = null;
	}

	init() {
		if (document.body.classList.contains('vo-embedded-standalone') == false) {
			document.body.classList.add('vo-editor');
		}
		this.build_switcher();
		this.build_board_placeholder();

		var saved = this.read_mode();
		if (saved != null) {
			this.set_mode(saved, true);
		}
		else {
			this.open_launcher();
		}
	}

	container() {
		//on body, not inside .wrapper: the light theme inverts the wrapper, and the start
		//screen wants its own cream palette instead of an inverted dark one
		return document.body;
	}

	read_mode() {
		try {
			var mode = window.localStorage.getItem(this.storage_key);
			return (mode == 'raster' || mode == 'board') ? mode : null;
		}
		catch (error) {
			return null;
		}
	}

	save_mode(mode) {
		try {
			window.localStorage.setItem(this.storage_key, mode);
		}
		catch (error) {
			//private mode: the choice just does not survive a reload
		}
	}

	set_mode(mode, silent) {
		if (this.modes[mode] == undefined) {
			return;
		}
		this.mode = mode;
		this.save_mode(mode);
		document.body.classList.toggle('vo-mode-raster', mode == 'raster');
		document.body.classList.toggle('vo-mode-board', mode == 'board');
		for (var button of document.querySelectorAll('.vo-mode-switch [data-mode]')) {
			var active = button.getAttribute('data-mode') == mode;
			button.setAttribute('aria-pressed', active ? 'true' : 'false');
		}
		if (mode == 'board') {
			this.open_board();
		}
		if (silent != true) {
			window.dispatchEvent(new CustomEvent('vulcan:mode', { detail: { mode: mode } }));
		}
	}

	/**
	 * Mode switch in the header: two options, the active one in ember.
	 */
	build_switcher() {
		var actions = document.querySelector('#vo_header .vo-actions');
		if (actions == null || document.querySelector('.vo-mode-switch') != null) {
			return;
		}
		var wrap = document.createElement('div');
		wrap.className = 'vo-mode-switch';
		wrap.setAttribute('role', 'group');
		wrap.setAttribute('aria-label', 'Modo do editor');
		//const, not var: with var every listener closes over the last key and every
		//button would switch to the same mode
		for (const key in this.modes) {
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'vo-mode-option';
			button.setAttribute('data-mode', key);
			button.setAttribute('aria-pressed', 'false');
			button.title = this.full_names[key];
			button.innerHTML = this.icon(key) + '<span class="vo-mode-label">' + this.modes[key] + '</span>';
			button.addEventListener('click', () => {
				this.set_mode(key);
				this.close_launcher();
			});
			wrap.appendChild(button);
		}
		this.build_photopea();

		var theme_button = document.getElementById('vo_theme');
		if (theme_button != null && theme_button.parentNode == actions) {
			actions.insertBefore(wrap, theme_button);
		}
		else {
			actions.appendChild(wrap);
		}
	}

	/**
	 * Shortcut to the site's Photopea page: same tab, so the browser's back returns to the
	 * editor. Only a link - no ad blocking, no hiding of Photopea's own account button.
	 */
	build_photopea() {
		if (document.querySelector('.vo-photopea') != null) {
			return;
		}
		var actions = document.querySelector('#vo_header .vo-actions') || document.querySelector('#vo_header .vh-tools');
		if (actions == null) {
			return;
		}
		var link = document.createElement('a');
		link.className = 'vo-ic vo-photopea vo-hide-mobile';
		link.href = 'https://vulcao.org/ferramentas/photopea/';
		link.title = 'Abrir no Photopea';
		link.setAttribute('aria-label', 'Abrir no Photopea');
		link.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5"/><path d="M12 7.5a4.5 4.5 0 1 0 4.5 4.5"/><circle cx="12" cy="12" r="1"/></svg>';
		var theme_button = document.getElementById('vo_theme');
		if (theme_button != null && theme_button.parentNode == actions) {
			actions.insertBefore(link, theme_button);
		}
		else {
			actions.appendChild(link);
		}
	}

	icon(mode) {
		if (mode == 'board') {
			return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="13" rx="2"/><path d="M12 17.5V21M8 21h8"/><path d="M7.5 13l3-3 2.5 2.5 2-2 1.5 1.5"/></svg>';
		}
		return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5V6a2 2 0 0 1 2-2h9l5 5v10.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M14.5 4v5.5H20"/><path d="M8.5 14.5c1.5-2 2.5 2 4 0s2.5 2 3.5 0"/></svg>';
	}

	/**
	 * Opening screen: the product asks which mode to start in. Both lead to the same
	 * document, so the cards describe the work, not two different apps.
	 */
	open_launcher() {
		if (this.launcher == null) {
			this.launcher = this.build_launcher();
			this.container().appendChild(this.launcher);
		}
		document.body.classList.add('vo-launcher-open');
		this.launcher.classList.add('open');
		var first = this.launcher.querySelector('.vo-mode-card');
		if (first != null) {
			first.focus();
		}
	}

	close_launcher() {
		document.body.classList.remove('vo-launcher-open');
		if (this.launcher != null) {
			this.launcher.classList.remove('open');
		}
	}

	build_launcher() {
		var overlay = document.createElement('div');
		overlay.className = 'vo-launcher';
		overlay.setAttribute('role', 'dialog');
		overlay.setAttribute('aria-modal', 'true');
		overlay.setAttribute('aria-label', 'Vulcanic Editor');

		var cards = '';
		cards += '<button type="button" class="vo-mode-card" data-mode="raster">';
		cards += '<span class="vo-card-icon">' + this.icon('raster') + '</span>';
		cards += '<span class="vo-card-title">Photoshop-like</span>';
		cards += '<span class="vo-card-text">Camadas, pincéis, seleções, filtros e plugins. O documento raster.</span>';
		cards += '</button>';
		cards += '<button type="button" class="vo-mode-card" data-mode="board">';
		cards += '<span class="vo-card-icon">' + this.icon('board') + '</span>';
		cards += '<span class="vo-card-title">Board</span>';
		cards += '<span class="vo-card-text">Quadro livre para desenhar, anotar e organizar. A mesma arte, do outro lado.</span>';
		cards += '</button>';

		overlay.innerHTML = ''
			+ '<div class="vo-launcher-panel">'
			+ '  <div class="vo-launcher-head">'
			+ '    <span class="vo-launcher-mark">V</span>'
			+ '    <div>'
			+ '      <h1 class="vo-launcher-title">Vulcanic Editor</h1>'
			+ '      <p class="vo-launcher-sub">Um documento, dois jeitos de trabalhar. Escolha por onde começar.</p>'
			+ '    </div>'
			+ '  </div>'
			+ '  <div class="vo-launcher-modes">' + cards + '</div>'
			+ '  <p class="vo-launcher-foot">Você troca de modo a qualquer momento no topo. O documento é o mesmo nos dois.</p>'
			+ '  <p class="vo-launcher-credits">miniPaint (MIT) &middot; Excalidraw (MIT)</p>'
			+ '</div>';

		overlay.addEventListener('click', (event) => {
			var card = event.target.closest('.vo-mode-card');
			if (card == null) {
				return;
			}
			this.set_mode(card.getAttribute('data-mode'));
			this.close_launcher();
		});
		overlay.addEventListener('keydown', (event) => {
			if (event.key == 'Escape') {
				this.close_launcher();
			}
		});
		return overlay;
	}

	build_board_placeholder() {
		if (document.querySelector('.vo-board-placeholder') != null) {
			return;
		}
		var panel = document.createElement('div');
		panel.className = 'vo-board-placeholder';
		panel.innerHTML = ''
			+ '<div class="vo-board-canvas"></div>'
			+ '<div class="vo-board-inner">'
			+ '  <span class="vo-card-icon">' + this.icon('board') + '</span>'
			+ '  <h2>Modo board</h2>'
			+ '  <p>Carregando o quadro...</p>'
			+ '</div>';
		this.board_host = panel.querySelector('.vo-board-canvas');
		this.board_panel = panel;
		this.container().appendChild(panel);
	}

	/**
	 * Board mode: Excalidraw arrives in its own chunk and the raster document is placed
	 * inside it as one image element. The board is infinite, so the image sits at the
	 * document origin and can be scaled there.
	 */
	async open_board() {
		if (this.board_opening == true) {
			return;
		}
		this.board_opening = true;
		try {
			var module = await import('../vulcan-editor/board.js');
			this.board_module = module;
			this.board = await module.mount_board(this.board_host, {});
			await this.board.ready;
			//the API exists a moment before the scene accepts changes: give it a beat,
			//otherwise the raster image is dropped on the floor
			await new Promise((resolve) => setTimeout(resolve, 400));
			await this.put_raster_in_board(this.board.api);
			this.board_panel.classList.add('mounted');
		}
		catch (error) {
			this.board_panel.classList.remove('mounted');
			var inner = document.querySelector('.vo-board-inner p');
			if (inner != null) {
				inner.textContent = 'O quadro nao pode ser carregado: ' + error.message;
			}
			console.error(error);
		}
		finally {
			this.board_opening = false;
		}
	}

	/**
	 * The raster side of the document as a PNG, ready to live inside the board.
	 */
	raster_png() {
		var app = window.VulcanApp;
		if (app == null || app.Layers == null || app.Config == null) {
			return null;
		}
		var canvas = document.createElement('canvas');
		canvas.width = app.Config.WIDTH;
		canvas.height = app.Config.HEIGHT;
		var ctx = canvas.getContext('2d');
		//the app draws a white sheet under the layers; without it the flattened image is
		//fully transparent and the board shows nothing at all
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		app.Layers.convert_layers_to_canvas(ctx, null, false);
		return {
			data_url: canvas.toDataURL('image/png'),
			width: canvas.width,
			height: canvas.height,
		};
	}

	async put_raster_in_board(api) {
		if (api == null || this.board_module == null || this.raster_placed == true) {
			return;
		}
		var raster = this.raster_png();
		if (raster == null) {
			return;
		}
		//the scene drops changes that arrive before it is mounted: place it and look
		//for it, retrying a few times instead of trusting one call
		for (var attempt = 0; attempt < 10; attempt++) {
			await this.board_module.set_raster_image(api, raster.data_url, raster.width, raster.height, this.board.exc);
			//backoff: the canvas ignores scene changes for the first seconds after mount
			await new Promise((resolve) => setTimeout(resolve, 200 + attempt * 400));
			var placed = api.getSceneElements().some((element) => element.customData && element.customData.vulcanRaster == true);
			if (placed) {
				this.raster_placed = true;
				api.scrollToContent(undefined, { fitToContent: true });
				return;
			}
		}
	}
}

export default Vulcan_editor_shell_class;
