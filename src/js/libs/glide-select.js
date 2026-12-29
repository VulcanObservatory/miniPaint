/**
 * GlideSelect - plain JS port of the GlideSelect component.
 * Same behaviour: chip trigger, pop menu, one highlight pill that glides between rows,
 * scrub (press and drag) selection, keyboard with typeahead, and a swap animation on change.
 * It wraps an existing <select>, which stays in the DOM as the source of truth.
 */

const SIZES = {
	sm: { chip: 26, row: 26, font: 12 },
	md: { chip: 30, row: 30, font: 12.5 },
	lg: { chip: 40, row: 38, font: 14 }
};
const PAD = 4;
const GAP = 1;
const MENU_GAP = 6;

const h = (tag, cls, parent) => {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	if (parent) parent.appendChild(node);
	return node;
};

const CHECK_SVG =
	'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>';
const CHEVRON_SVG =
	'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

export default class GlideSelect {
	constructor(select, options = {}) {
		this.select = select;
		this.opts = {
			size: 'md',
			radius: 9,
			menuWidth: 0,
			popDuration: 180,
			glideDuration: 220,
			rememberPosition: true,
			placeholder: 'Selecionar',
			...options
		};
		this.phase = 'closed';
		this.active = null;
		this.instant = false;
		this.scrub = null;
		this.destroyed = false;
		this.lastSignature = '';

		this.build();
		this.bind();
		this.syncOptions(true);
	}

	build() {
		const o = this.opts;
		const size = SIZES[o.size] || SIZES.md;
		const root = h('div', 'gs-root');
		root.style.setProperty('--gs-radius', `${o.radius}px`);
		root.style.setProperty('--gs-inner-radius', `${Math.max(3, o.radius - 3)}px`);
		root.style.setProperty('--gs-chip', `${size.chip}px`);
		root.style.setProperty('--gs-row', `${size.row}px`);
		root.style.setProperty('--gs-font', `${size.font}px`);
		root.style.setProperty('--gs-pop', `${o.popDuration}ms`);
		root.style.setProperty('--gs-glide', `${o.glideDuration}ms`);

		const trigger = h('button', 'gs-trigger', root);
		trigger.type = 'button';
		trigger.setAttribute('role', 'combobox');
		trigger.setAttribute('aria-haspopup', 'listbox');
		trigger.setAttribute('aria-expanded', 'false');
		const label = h('span', 'gs-label', trigger);
		const caret = h('span', 'gs-caret', trigger);
		caret.innerHTML = CHEVRON_SVG;

		const menu = h('div', 'gs-menu', root);
		menu.dataset.state = 'closed';
		const list = h('div', 'gs-list', menu);
		list.setAttribute('role', 'listbox');
		const pill = h('span', 'gs-pill', list);

		this.el = root;
		this.triggerEl = trigger;
		this.labelEl = label;
		this.menuEl = menu;
		// the menu moves to body while open, so it carries its own copy of the size tokens
		menu.style.setProperty('--gs-radius', `${o.radius}px`);
		menu.style.setProperty('--gs-inner-radius', `${Math.max(3, o.radius - 3)}px`);
		menu.style.setProperty('--gs-row', `${size.row}px`);
		menu.style.setProperty('--gs-font', `${size.font}px`);
		menu.style.setProperty('--gs-pop', `${o.popDuration}ms`);
		menu.style.setProperty('--gs-glide', `${o.glideDuration}ms`);
		this.listEl = list;
		this.pillEl = pill;

		// keep the native select reachable for app code, but out of sight
		this.select.classList.add('gs-source');
		this.select.setAttribute('tabindex', '-1');
		this.select.setAttribute('aria-hidden', 'true');
		this.select.parentNode.insertBefore(root, this.select.nextSibling);

		const width = Math.max(64, Math.round(this.select.getBoundingClientRect().width || 0));
		root.style.minWidth = `${width}px`;
		this.opts.menuWidth = Math.max(width, 150);
		menu.style.width = `${this.opts.menuWidth}px`;
	}

	/* ---- options ---- */

	signature() {
		return Array.from(this.select.options)
			.map((op) => `${op.value}\u0001${op.textContent}`)
			.join('\u0002');
	}

	syncOptions(force) {
		const sig = this.signature();
		if (!force && sig === this.lastSignature) {
			this.syncValue();
			return;
		}
		this.lastSignature = sig;
		this.items = Array.from(this.select.options).map((op) => ({
			value: op.value,
			label: (op.textContent || op.value || '').trim(),
			disabled: op.disabled
		}));
		// rows
		Array.from(this.listEl.querySelectorAll('.gs-option')).forEach((n) => n.remove());
		this.items.forEach((item, index) => {
			const row = h('div', 'gs-option', this.listEl);
			row.dataset.index = String(index);
			row.setAttribute('role', 'option');
			row.setAttribute('id', `${this.uid()}-${index}`);
			const text = h('span', 'gs-option-label', row);
			text.textContent = item.label;
			const tick = h('span', 'gs-tick', row);
			tick.innerHTML = CHECK_SVG;
			if (item.disabled) row.setAttribute('data-disabled', '');
		});
		this.rows = Array.from(this.listEl.querySelectorAll('.gs-option'));
		this.syncValue();
	}

	uid() {
		if (!this._uid) this._uid = 'gs' + Math.random().toString(36).slice(2, 8);
		return this._uid;
	}

	index() {
		return this.items ? this.items.findIndex((it) => it.value === this.select.value) : -1;
	}

	syncValue() {
		const i = this.index();
		const item = i >= 0 ? this.items[i] : null;
		this.labelEl.textContent = item ? item.label : this.opts.placeholder;
		this.el.dataset.empty = item ? '' : '1';
		if (this.rows) {
			this.rows.forEach((row, index) => {
				if (index === i) row.setAttribute('aria-selected', 'true');
				else row.removeAttribute('aria-selected');
			});
		}
		if (this.phase === 'open') this.moveActive(i, true);
		this.triggerEl.setAttribute('aria-label', this.select.getAttribute('aria-label') || item ? item.label : this.opts.placeholder);
		this.lastValue = this.select.value;
	}

	/* ---- open / close ---- */

	open(viaKey) {
		if (this.select.disabled) return;
		clearTimeout(this.closeTimer);
		this.instant = true;
		const i = this.index();
		this.active = i >= 0 ? i : viaKey ? 0 : null;
		this.phase = 'open';
		this.el.dataset.open = '';
		// the chrome clips (overflow) and stacks below the canvas: the menu lives on body while open
		if (this.menuEl.parentNode !== document.body) document.body.appendChild(this.menuEl);
		this.triggerEl.setAttribute('aria-expanded', 'true');
		this.menuEl.dataset.state = 'closed';
		this.placeMenu();
		// force a reflow so the pop transition runs from the closed state
		void this.menuEl.offsetHeight;
		this.menuEl.dataset.state = 'open';
		this.jumpPill();
		this.moveActive(this.active, true);
		document.addEventListener('pointerdown', this.onDocDown, true);
	}

	/**
	 * Position the menu at the trigger, in viewport coordinates. The app root can carry a filter
	 * (the light theme inverts it) and the chrome can carry a backdrop filter, both of which make
	 * an ancestor the containing block for fixed children. So the menu is measured once at the
	 * origin and the difference is applied: correct whatever the containing block turns out to be.
	 */
	placeMenu() {
		const rect = this.triggerEl.getBoundingClientRect();
		const height = this.listEl.offsetHeight + PAD * 2;
		const side = window.innerHeight - rect.bottom < height + MENU_GAP && rect.top > height + MENU_GAP ? 'top' : 'bottom';
		this.menuEl.dataset.side = side;
		this.menuEl.style.width = `${this.opts.menuWidth}px`;
		this.menuEl.style.left = '0px';
		this.menuEl.style.top = '0px';
		this.menuEl.style.bottom = 'auto';
		const origin = this.menuEl.getBoundingClientRect();
		this.menuEl.style.left = `${Math.round(rect.left - origin.left)}px`;
		this.menuEl.style.top = `${Math.round((side === 'bottom' ? rect.bottom + MENU_GAP : rect.top - height - MENU_GAP) - origin.top)}px`;
	}

	close(mode) {
		if (this.phase === 'closed') return;
		this.active = null;
		clearTimeout(this.closeTimer);
		this.el.removeAttribute('data-open');
		this.triggerEl.setAttribute('aria-expanded', 'false');
		document.removeEventListener('pointerdown', this.onDocDown, true);
		if (mode === 'instant') {
			this.phase = 'closed';
			this.menuEl.dataset.state = 'closed';
			this.restoreMenu();
			return;
		}
		this.menuEl.dataset.state = 'closed';
		this.phase = 'closing';
		this.closeTimer = setTimeout(() => {
			this.phase = 'closed';
			this.restoreMenu();
		}, Math.round((this.opts.popDuration * 2) / 3) + 20);
	}

	restoreMenu() {
		if (this.menuEl.parentNode !== this.el) this.el.appendChild(this.menuEl);
	}

	pick(index, viaKey) {
		const item = this.items[index];
		if (!item || item.disabled) {
			this.close('instant');
			return;
		}
		if (item.value !== this.select.value) {
			this.select.value = item.value;
			this.syncValue();
			this.select.dispatchEvent(new Event('input', { bubbles: true }));
			this.select.dispatchEvent(new Event('change', { bubbles: true }));
			if (!viaKey) {
				this.el.dataset.swap = '';
				this.swapTimer = setTimeout(() => this.el.removeAttribute('data-swap'), 200);
			}
		}
		this.close('instant');
		this.triggerEl.focus({ preventScroll: true });
	}

	/* ---- highlight pill ---- */

	jumpPill() {
		const p = this.pillEl;
		p.style.transition = 'none';
		p.style.transform = `translateY(${Math.max(0, this.index()) * this.step()}px)`;
		p.style.opacity = '0';
		void p.offsetHeight;
		p.style.transition = '';
	}

	step() {
		const row = SIZES[this.opts.size] ? SIZES[this.opts.size].row : SIZES.md.row;
		return row + GAP;
	}

	moveActive(index, force) {
		const p = this.pillEl;
		if (this.phase !== 'open') return;
		if (index === null || index < 0) {
			p.style.opacity = '0';
			return;
		}
		const jump = force || this.instant || p.style.opacity !== '1';
		p.style.transitionDuration = jump ? '0ms, 150ms' : '';
		p.style.transform = `translateY(${index * this.step()}px)`;
		p.style.opacity = '1';
		this.instant = false;
		this.listEl.dataset.live = '';
		this.active = index;
	}

	/* ---- events ---- */

	bind() {
		this.onTriggerDown = (event) => {
			if (event.button !== 0) return;
			event.preventDefault();
			this.triggerEl.focus({ preventScroll: true });
			if (this.phase === 'open') this.close('pop');
			else this.open(false);
		};
		this.onTriggerKey = (event) => {
			const k = event.key;
			const n = this.items.length;
			const current = this.active !== null ? this.active : Math.max(0, this.index());
			if (this.phase !== 'open') {
				if (k === 'Enter' || k === ' ' || k === 'ArrowDown' || k === 'ArrowUp') {
					event.preventDefault();
					this.open(true);
				}
				return;
			}
			const go = (index) => {
				event.preventDefault();
				this.instant = true;
				this.moveActive(Math.min(n - 1, Math.max(0, index)), true);
			};
			if (k === 'ArrowDown' || k === 'ArrowUp') {
				go(this.active === null ? current : current + (k === 'ArrowDown' ? 1 : -1));
			} else if (k === 'Home' || k === 'End') {
				go(k === 'Home' ? 0 : n - 1);
			} else if (k === 'Enter' || k === ' ') {
				event.preventDefault();
				this.pick(current, true);
			} else if (k === 'Escape' || k === 'Tab') {
				if (k === 'Escape') event.preventDefault();
				this.close('instant');
			} else if (k.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
				const ch = k.toLowerCase();
				for (let step = 1; step <= n; step++) {
					const i = (current + step) % n;
					if (this.items[i].label.toLowerCase().startsWith(ch)) {
						go(i);
						break;
					}
				}
			}
		};
		this.onDocDown = (event) => {
			// the menu lives on body while open, so both hosts count as inside
			if (this.el.contains(event.target) || this.menuEl.contains(event.target)) return;
			this.close('pop');
		};
		this.rowAt = (y) => {
			const top = this.listEl.getBoundingClientRect().top;
			const i = Math.floor((y - top - PAD) / this.step());
			return i >= 0 && i < this.items.length ? i : null;
		};
		this.onListDown = (event) => {
			if (this.scrub) return;
			try {
				this.listEl.setPointerCapture(event.pointerId);
			} catch (error) {
				// capture unavailable
			}
			this.scrub = { id: event.pointerId };
			this.instant = true;
			this.moveActive(this.rowAt(event.clientY), true);
		};
		this.onListMove = (event) => {
			if (!this.scrub || this.scrub.id !== event.pointerId) return;
			const i = this.rowAt(event.clientY);
			if (i !== this.active) this.moveActive(i, false);
		};
		this.onListUp = (event) => {
			if (!this.scrub || this.scrub.id !== event.pointerId) return;
			const i = event.type === 'pointerup' ? this.rowAt(event.clientY) : null;
			this.scrub = null;
			if (i !== null) this.pick(i, false);
			else if (!this.opts.rememberPosition) this.moveActive(null);
		};
		this.onListOver = (event) => {
			if (event.pointerType === 'touch' || this.scrub) return;
			const row = event.target.closest && event.target.closest('.gs-option');
			if (!row) return;
			const i = Number(row.dataset.index);
			if (i !== this.active) this.moveActive(i, false);
		};
		this.onSelectChange = () => this.syncValue();

		this.triggerEl.addEventListener('pointerdown', this.onTriggerDown);
		this.triggerEl.addEventListener('keydown', this.onTriggerKey);
		this.listEl.addEventListener('pointerdown', this.onListDown);
		this.listEl.addEventListener('pointermove', this.onListMove);
		this.listEl.addEventListener('pointerup', this.onListUp);
		this.listEl.addEventListener('pointercancel', this.onListUp);
		this.listEl.addEventListener('lostpointercapture', this.onListUp);
		this.listEl.addEventListener('pointerover', this.onListOver);
		this.select.addEventListener('change', this.onSelectChange);
	}

	/** the mount tick calls this: the app rewrites options and values directly */
	poll() {
		this.syncOptions(false);
	}

	destroy() {
		this.destroyed = true;
		clearTimeout(this.closeTimer);
		clearTimeout(this.swapTimer);
		document.removeEventListener('pointerdown', this.onDocDown, true);
		this.select.classList.remove('gs-source');
		this.select.removeEventListener('change', this.onSelectChange);
		if (this.el.parentNode) this.el.parentNode.removeChild(this.el);
	}
}
