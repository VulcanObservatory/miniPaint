/*
 * Observatório do Vulcão — windows: floating panels and dialogs can be resized, and their size
 * is remembered. miniPaint already floats panels when their title is dragged; this adds a size
 * to that, plus the same for dialogs. Sizes live in localStorage, and View > Panels > Reset
 * forgets them.
 */

import app from './../app.js';

const STORAGE_KEY = 'vulcan_window_sizes';
const MIN_WIDTH = 220;
const MIN_HEIGHT = 140;

class Vulcan_windows_class {

	constructor() {
		this.sizes = this.read();
		this.observer = null;
	}

	init() {
		this.watch_floating_panels();
		this.watch_dialogs();
		this.watch_panels_reset();
	}

	read() {
		try {
			var saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
			return (saved && typeof saved == 'object') ? saved : { panels: {}, dialogs: {} };
		}
		catch (error) {
			return { panels: {}, dialogs: {} };
		}
	}

	save() {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(this.sizes));
		}
		catch (error) {
			//storage disabled: sizes work until the page is closed
		}
	}

	// ---------------------------------------------------------------- panels
	watch_floating_panels() {
		var area = document.getElementById('floating_panels');
		if (!area) {
			return;
		}
		this.apply_to_panels(area);
		this.observer = new MutationObserver(() => this.apply_to_panels(area));
		this.observer.observe(area, { childList: true, subtree: false });
	}

	apply_to_panels(area) {
		var blocks = area.querySelectorAll('.block');
		for (var i = 0; i < blocks.length; i++) {
			this.setup_panel(blocks[i]);
		}
	}

	setup_panel(block) {
		var name = block.getAttribute('data-panel') || block.id || '';
		if (!name || block.dataset.voWindow == '1') {
			return;
		}
		block.dataset.voWindow = '1';
		block.dataset.voName = name;

		var size = this.sizes.panels[name];
		if (size && size.w >= MIN_WIDTH && size.h >= MIN_HEIGHT) {
			block.style.width = size.w + 'px';
			block.style.height = size.h + 'px';
			block.style.maxHeight = 'none';
		}
		this.add_grip(block, (w, h) => {
			this.sizes.panels[name] = { w: w, h: h };
			this.save();
		});
	}

	// --------------------------------------------------------------- dialogs
	watch_dialogs() {
		var area = document.getElementById('popups');
		if (!area) {
			return;
		}
		new MutationObserver(() => {
			var popups = area.querySelectorAll('.popup');
			for (var i = 0; i < popups.length; i++) {
				this.setup_dialog(popups[i]);
			}
		}).observe(area, { childList: true });
	}

	setup_dialog(popup) {
		if (popup.dataset.voWindow == '1') {
			return;
		}
		popup.dataset.voWindow = '1';
		var title_el = popup.querySelector('h2');
		var title = title_el ? title_el.textContent.trim() : '';
		if (!title) {
			return;
		}
		popup.dataset.voName = title;

		var size = this.sizes.dialogs[title];
		if (size && size.w >= MIN_WIDTH) {
			popup.style.width = size.w + 'px';
			popup.style.maxWidth = 'calc(100vw - 24px)';
		}
		if (size && size.h >= MIN_HEIGHT) {
			popup.style.height = size.h + 'px';
			popup.style.maxHeight = 'calc(100vh - 24px)';
		}
		this.add_grip(popup, (w, h) => {
			this.sizes.dialogs[title] = { w: w, h: h };
			this.save();
		});
	}

	// ------------------------------------------------------------------ grip
	add_grip(element, on_change) {
		if (element.querySelector(':scope > .vo-grip')) {
			return;
		}
		var grip = document.createElement('div');
		grip.className = 'vo-grip';
		element.appendChild(grip);

		grip.addEventListener('pointerdown', (event) => {
			event.preventDefault();
			event.stopPropagation();
			var rect = element.getBoundingClientRect();
			var start_x = event.clientX;
			var start_y = event.clientY;
			var start_w = rect.width;
			var start_h = rect.height;
			grip.setPointerCapture(event.pointerId);

			var move = (move_event) => {
				var width = Math.max(MIN_WIDTH, Math.round(start_w + move_event.clientX - start_x));
				var height = Math.max(MIN_HEIGHT, Math.round(start_h + move_event.clientY - start_y));
				element.style.width = width + 'px';
				element.style.height = height + 'px';
				element.style.maxWidth = 'calc(100vw - 24px)';
				element.style.maxHeight = 'calc(100vh - 24px)';
			};
			var up = () => {
				grip.removeEventListener('pointermove', move);
				grip.removeEventListener('pointerup', up);
				grip.removeEventListener('pointercancel', up);
				var final_rect = element.getBoundingClientRect();
				on_change(Math.round(final_rect.width), Math.round(final_rect.height));
			};
			grip.addEventListener('pointermove', move);
			grip.addEventListener('pointerup', up);
			grip.addEventListener('pointercancel', up);
		});
	}

	// ----------------------------------------------------------- reset hook
	watch_panels_reset() {
		var panels = app.GUI && app.GUI.GUI_panels;
		if (!panels || typeof panels.reset != 'function') {
			return;
		}
		var original = panels.reset.bind(panels);
		panels.reset = () => {
			original();
			this.sizes = { panels: {}, dialogs: {} };
			this.save();
			var area = document.getElementById('floating_panels');
			if (area) {
				var blocks = area.querySelectorAll('.block');
				for (var i = 0; i < blocks.length; i++) {
					blocks[i].style.width = '';
					blocks[i].style.height = '';
				}
			}
		};
	}
}

export default Vulcan_windows_class;
