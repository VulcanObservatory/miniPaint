/**
 * ScrubField - plain JS port of the ScrubField component.
 * Drag a number field sideways to change it (Figma/Adobe style): sensitivity per pixel,
 * rubber band past the limits, a live delta ghost, a fill bar, Shift = coarse, Alt = fine,
 * click to type, arrows/Home/End from the keyboard, Escape cancels the drag.
 *
 * Not wired into the app yet: the mount pass that applies it to every number field is the
 * next step, so this file is inert until something imports it.
 */

const LEAN = 4;
const SIZES = {
	sm: { height: 26, font: 12, radius: 6, width: 96 },
	md: { height: 30, font: 12.5, radius: 8, width: 120 },
	lg: { height: 40, font: 15, radius: 10, width: 150 }
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const decimalsOf = (n) => {
	const s = String(n);
	const i = s.indexOf('.');
	return i < 0 ? 0 : s.length - i - 1;
};

const prefersReduced = () =>
	typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;

export default class ScrubField {
	/**
	 * @param {HTMLInputElement} input number input the app already owns
	 * @param {object} options overrides of the component props
	 */
	constructor(input, options = {}) {
		this.input = input;
		this.opts = {
			size: 'sm',
			sensitivity: 2,
			rubberReach: 8,
			returnDuration: 300,
			coarseMultiplier: 10,
			fineMultiplier: 0.1,
			showDelta: true,
			showFill: true,
			...options
		};

		const read = (name, fallback) => {
			const raw = input.getAttribute(name);
			if (raw === null || raw === '') return fallback;
			const n = Number(raw);
			return Number.isFinite(n) ? n : fallback;
		};
		this.min = read('min', 0);
		this.max = read('max', 100);
		this.step = read('step', 1) || 1;
		this.value = clamp(Number(input.value || this.min), this.min, this.max);
		this.baseDecimals = decimalsOf(this.step);
		this.fineDecimals = Math.min(6, this.baseDecimals + decimalsOf(this.opts.fineMultiplier));
		this.drag = null;
		this.typing = false;
		this.draft = null;
		this.moved = false;
		this.destroyed = false;

		this.build();
		this.bind();
		this.paint(this.value);
	}

	build() {
		const size = SIZES[this.opts.size] || SIZES.sm;
		const wrap = document.createElement('span');
		wrap.className = 'scrub';
		wrap.style.setProperty('--scrub-h', `${size.height}px`);
		wrap.style.setProperty('--scrub-font', `${size.font}px`);
		wrap.style.setProperty('--scrub-radius', `${size.radius}px`);
		wrap.style.setProperty('--scrub-w', `${size.width}px`);

		const fill = document.createElement('span');
		fill.className = 'scrub-fill';
		const chip = document.createElement('span');
		chip.className = 'scrub-chip';
		const ghost = document.createElement('span');
		ghost.className = 'scrub-ghost';

		wrap.appendChild(fill);
		wrap.appendChild(chip);
		wrap.appendChild(ghost);

		this.el = wrap;
		this.fillEl = fill;
		this.chipEl = chip;
		this.ghostEl = ghost;

		// the app's own input becomes the editing surface inside the chip
		this.input.classList.add('scrub-input');
		this.input.parentNode.insertBefore(wrap, this.input);
		chip.appendChild(this.input);
		this.input.setAttribute('inputmode', 'decimal');
	}

	/* ---- value plumbing ---- */

	fmt(value) {
		const scaled = value * 10 ** this.baseDecimals;
		return value.toFixed(Math.abs(scaled - Math.round(scaled)) < 1e-6 ? this.baseDecimals : this.fineDecimals);
	}

	signed(delta) {
		return (delta < 0 ? '\u2212' : '+') + this.fmt(Math.abs(delta));
	}

	reach() {
		return (this.opts.rubberReach / 100) * Math.max(this.max - this.min, Number.EPSILON);
	}

	bend(raw) {
		const r = this.reach();
		return r ? Math.sign(raw) * r * Math.log1p(Math.abs(raw) / r) : 0;
	}

	unbend(over) {
		const r = this.reach();
		return r ? Math.sign(over) * r * Math.expm1(Math.abs(over) / r) : 0;
	}

	toShown(raw) {
		const c = clamp(raw, this.min, this.max);
		return c + this.bend(raw - c);
	}

	toRaw(shown) {
		const c = clamp(shown, this.min, this.max);
		return c + this.unbend(shown - c);
	}

	multiplier(event) {
		if (event.shiftKey) return this.opts.coarseMultiplier;
		if (event.altKey) return this.opts.fineMultiplier;
		return 1;
	}

	paint(shown) {
		if (!this.typing) this.input.value = this.fmt(shown);
		this.chipEl.dataset.over = shown < this.min || shown > this.max ? 'true' : 'false';
		const r = this.reach();
		const lean = prefersReduced() || !r ? 0 : clamp((shown - clamp(shown, this.min, this.max)) / r, -1, 1) * LEAN;
		this.chipEl.style.transform = lean ? `translateX(${lean}px)` : '';
		if (this.opts.showFill) {
			const k = (clamp(shown, this.min, this.max) - this.min) / Math.max(this.max - this.min, Number.EPSILON);
			this.fillEl.style.transform = `scaleX(${k})`;
		}
	}

	/** write the value through to the app, the same way a keystroke would */
	commit(next, type = 'input') {
		const rounded = clamp(Number(next.toFixed(this.fineDecimals)), this.min, this.max);
		if (rounded === this.value) return;
		this.value = rounded;
		this.input.value = this.fmt(rounded);
		this.input.dispatchEvent(new Event(type, { bubbles: true }));
	}

	/* ---- events ---- */

	bind() {
		this.onDown = (event) => {
			if (this.drag || event.button !== 0 || this.typing) return;
			if (event.target === this.input && document.activeElement === this.input) return;
			if (event.pointerType !== 'touch') event.preventDefault();
			this.moved = false;
			this.drag = {
				id: event.pointerId,
				x: event.clientX,
				raw: this.toRaw(this.value),
				mult: this.multiplier(event),
				before: this.value,
				slack: event.pointerType === 'touch' ? 8 : 3,
				left: this.chipEl.getBoundingClientRect().left
			};
			try {
				this.el.setPointerCapture(event.pointerId);
			} catch (error) {
				// capture unavailable
			}
			this.escListener = (e) => {
				if (e.key === 'Escape') this.end(true);
			};
			window.addEventListener('keydown', this.escListener);
		};

		this.onMove = (event) => {
			const g = this.drag;
			if (!g || event.pointerId !== g.id) return;
			if (!g.moved) {
				if (Math.abs(event.clientX - g.x) < g.slack) return;
				g.moved = true;
				this.moved = true;
				g.x = event.clientX;
				this.el.dataset.dragging = '';
				document.documentElement.style.cursor = 'ew-resize';
			}
			const m = this.multiplier(event);
			if (m !== g.mult) {
				g.mult = m;
				g.raw = this.toRaw(this.value);
				g.x = event.clientX;
			}
			const raw = g.raw + Math.round((event.clientX - g.x) / this.opts.sensitivity) * this.step * m;
			this.paint(this.toShown(raw));
			this.commit(clamp(raw, this.min, this.max), 'input');
			if (this.opts.showDelta) {
				this.ghostEl.style.translate = `calc(${event.clientX - g.left}px - 50%) -100%`;
				this.ghostEl.textContent = this.signed(this.toShown(raw) - g.before);
				this.ghostEl.dataset.on = '';
			}
		};

		this.onUp = () => this.end(false);

		this.onKeyDown = (event) => {
			const typed = this.draft !== null && this.draft.trim() !== '' ? Number(this.draft) : NaN;
			const from = Number.isNaN(typed) ? this.value : typed;
			const deltas = {
				ArrowUp: this.step * this.multiplier(event),
				ArrowDown: -this.step * this.multiplier(event),
				PageUp: this.step * this.opts.coarseMultiplier,
				PageDown: -this.step * this.opts.coarseMultiplier
			};
			const delta = deltas[event.key];
			if (delta !== undefined || event.key === 'Home' || event.key === 'End') {
				event.preventDefault();
				this.leaveTyping();
				this.commit(delta !== undefined ? from + delta : event.key === 'Home' ? this.min : this.max, 'input');
				this.paint(this.value);
				this.input.dispatchEvent(new Event('change', { bubbles: true }));
			} else if (event.key === 'Enter') {
				event.preventDefault();
				this.input.blur();
			} else if (event.key === 'Escape') {
				event.preventDefault();
				this.leaveTyping();
				this.input.blur();
			}
		};

		this.onFocus = () => {
			this.typing = true;
			this.draft = this.input.value;
			this.input.select();
		};

		this.onBlur = () => {
			const n = this.draft === null ? NaN : parseFloat(String(this.draft).replace(/[^\d.-]/g, ''));
			if (!Number.isNaN(n)) {
				this.commit(n, 'input');
				this.input.dispatchEvent(new Event('change', { bubbles: true }));
			}
			this.leaveTyping();
			this.paint(this.value);
		};

		this.onInput = () => {
			if (this.typing) this.draft = this.input.value;
		};

		this.el.addEventListener('pointerdown', this.onDown);
		this.el.addEventListener('pointermove', this.onMove);
		this.el.addEventListener('pointerup', this.onUp);
		this.el.addEventListener('pointercancel', this.onUp);
		this.el.addEventListener('lostpointercapture', this.onUp);
		this.input.addEventListener('keydown', this.onKeyDown);
		this.input.addEventListener('focus', this.onFocus);
		this.input.addEventListener('blur', this.onBlur);
		this.input.addEventListener('input', this.onInput);
	}

	leaveTyping() {
		this.typing = false;
		this.draft = null;
		this.input.value = this.fmt(this.value);
	}

	end(cancel) {
		const g = this.drag;
		if (!g) return;
		this.drag = null;
		this.el.removeAttribute('data-dragging');
		this.ghostEl.removeAttribute('data-on');
		document.documentElement.style.cursor = '';
		if (this.escListener) {
			window.removeEventListener('keydown', this.escListener);
			this.escListener = null;
		}
		if (cancel) {
			this.commit(g.before, 'input');
			this.paint(g.before);
			return;
		}
		if (!g.moved) {
			this.input.focus();
			return;
		}
		this.paint(this.value);
		if (this.value !== g.before) this.input.dispatchEvent(new Event('change', { bubbles: true }));
	}

	/** the mount tick calls this: the app writes input.value directly all the time */
	poll() {
		if (this.typing || this.drag) return;
		const n = Number(this.input.value);
		if (Number.isFinite(n) && n !== this.value) {
			this.value = clamp(n, this.min, this.max);
			this.paint(this.value);
		}
	}

	setBounds() {
		const read = (name, fallback) => {
			const raw = this.input.getAttribute(name);
			if (raw === null || raw === '') return fallback;
			const n = Number(raw);
			return Number.isFinite(n) ? n : fallback;
		};
		const min = read('min', this.min);
		const max = read('max', this.max);
		if (min === this.min && max === this.max) return;
		this.min = min;
		this.max = max;
		this.paint(this.value);
	}

	destroy() {
		this.destroyed = true;
		if (this.escListener) window.removeEventListener('keydown', this.escListener);
		this.input.classList.remove('scrub-input');
		if (this.el.parentNode) this.el.parentNode.insertBefore(this.input, this.el);
		if (this.el.parentNode) this.el.parentNode.removeChild(this.el);
	}
}
