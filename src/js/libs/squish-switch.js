/**
 * SquishSwitch - plain JS port of the SquishSwitch component.
 * A switch with spring physics: the thumb springs to its side, stretches while it travels
 * (velocity drives scaleX, scaleY compensates), swells a little on hover, and can be dragged
 * across to toggle. Escape cancels a drag.
 *
 * Not mounted on the app yet: converting every checkbox into a switch is a design decision
 * (dense dialogs may want to keep a plain checkbox), so this file is inert until something
 * imports it.
 */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const MAX_STRETCH = 0.4;
const STRETCH_SPEED = 600;
const TAP_SLOP = { fine: 4, coarse: 8 };

const prefersReduced = () =>
	typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;

export default class SquishSwitch {
	/**
	 * @param {HTMLInputElement} input checkbox the app already owns and reads
	 * @param {object} options width, height, speed, stretch, hoverScale, colors
	 */
	constructor(input, options = {}) {
		this.input = input;
		this.opts = {
			width: 44,
			height: 24,
			speed: 50,
			stretch: 36,
			hoverScale: 1.035,
			colorDuration: 320,
			...options
		};
		this.inset = Math.max(3, Math.round(this.opts.height * 0.11));
		this.thumb = this.opts.height - this.inset * 2;
		this.min = this.inset;
		this.max = this.opts.width - this.inset - this.thumb;
		this.mid = (this.min + this.max) / 2;

		this.on = !!input.checked;
		this.x = this.on ? this.max : this.min;
		this.vx = 0;
		this.swell = 1;
		this.vswell = 0;
		this.dragging = false;
		this.grip = null;
		this.raf = 0;
		this.last = 0;
		this.destroyed = false;

		this.build();
		this.bind();
		this.paint();
	}

	build() {
		const o = this.opts;
		const root = document.createElement('span');
		root.className = 'ss-root';
		root.style.setProperty('--ss-w', `${o.width}px`);
		root.style.setProperty('--ss-h', `${o.height}px`);
		root.style.setProperty('--ss-inset', `${this.inset}px`);
		root.style.setProperty('--ss-thumb', `${this.thumb}px`);
		root.style.setProperty('--ss-r', `${Math.min(o.height / 2, o.height / 2)}px`);
		root.style.setProperty('--ss-thumb-r', `${Math.max(2, o.height / 2 - this.inset)}px`);
		root.style.setProperty('--ss-fade', `${o.colorDuration}ms`);

		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'ss-switch';
		button.setAttribute('role', 'switch');
		const track = document.createElement('span');
		track.className = 'ss-track';
		const thumb = document.createElement('span');
		thumb.className = 'ss-thumb';
		track.appendChild(thumb);
		button.appendChild(track);
		root.appendChild(button);

		this.el = root;
		this.buttonEl = button;
		this.trackEl = track;
		this.thumbEl = thumb;

		// the app's checkbox stays as the source of truth
		this.input.classList.add('ss-source');
		this.input.setAttribute('tabindex', '-1');
		this.input.setAttribute('aria-hidden', 'true');
		this.input.parentNode.insertBefore(root, this.input.nextSibling);
		this.syncAria();
	}

	syncAria() {
		this.buttonEl.setAttribute('aria-checked', this.on ? 'true' : 'false');
		this.el.dataset.on = this.on ? '' : '';
		if (this.on) this.el.dataset.on = '';
		else delete this.el.dataset.on;
	}

	/* ---- motion ---- */

	kick() {
		if (this.raf || this.destroyed) return;
		this.last = performance.now();
		this.raf = requestAnimationFrame((now) => this.frame(now));
	}

	frame(now) {
		this.raf = 0;
		const reduce = prefersReduced();
		const dt = clamp((now - this.last) / 1000, 0, 1 / 20);
		this.last = now;
		const target = this.on ? this.max : this.min;
		const stiffness = 170 - (50 - clamp(this.opts.speed, 0, 100)) * 1.1;
		const damping = 21.5;
		const mass = 0.9;
		const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
		const h = dt / steps;
		for (let i = 0; i < steps; i++) {
			if (!this.dragging) {
				const a = (-stiffness * (this.x - target) - damping * this.vx) / mass;
				this.vx += a * h;
				this.x += this.vx * h;
			}
			const swellTarget = this.hovered && !reduce ? this.opts.hoverScale : 1;
			const sa = 520 * (swellTarget - this.swell) - 34 * this.vswell;
			this.vswell += sa * h / 0.6;
			this.swell += this.vswell * h;
		}
		if (reduce) {
			this.x = this.dragging ? this.x : target;
			this.vx = 0;
			this.swell = 1;
			this.vswell = 0;
		}
		const settled = Math.abs(this.x - target) < 0.1 && Math.abs(this.vx) < 1 && Math.abs(this.swell - 1) < 0.002;
		if (settled && !this.dragging) {
			this.x = target;
			this.vx = 0;
		}
		this.paint();
		if (!settled) this.kick();
	}

	paint() {
		const gain = prefersReduced() ? 0 : clamp(this.opts.stretch, 0, 100) / 100;
		const stretch = 1 + Math.min(MAX_STRETCH, Math.abs(this.vx) / STRETCH_SPEED) * gain;
		this.thumbEl.style.transform = `translateX(${this.x.toFixed(2)}px) scale(${(stretch * this.swell).toFixed(4)}, ${(this.swell / stretch).toFixed(4)})`;
	}

	/* ---- events ---- */

	bind() {
		this.localX = (clientX) => {
			const rect = this.trackEl.getBoundingClientRect();
			const scale = rect.width / (this.trackEl.offsetWidth || rect.width) || 1;
			return (clientX - rect.left) / scale;
		};

		this.onDown = (event) => {
			if (this.grip || event.button !== 0) return;
			this.grip = {
				id: event.pointerId,
				grab: null,
				moved: false,
				startX: event.clientX,
				onAtPress: this.on,
				slop: event.pointerType === 'touch' ? TAP_SLOP.coarse : TAP_SLOP.fine
			};
			try {
				this.buttonEl.setPointerCapture(event.pointerId);
			} catch (error) {
				// capture unavailable
			}
			this.dragging = true;
			this.el.dataset.held = '';
		};

		this.onMove = (event) => {
			const g = this.grip;
			if (!g || g.id !== event.pointerId) return;
			const lx = this.localX(event.clientX);
			if (g.grab === null) {
				g.grab = lx - this.x;
				return;
			}
			if (!g.moved && Math.abs(event.clientX - g.startX) > g.slop) g.moved = true;
			if (!g.moved) return;
			const next = clamp(lx - g.grab, this.min, this.max);
			this.vx = (next - this.x) * 60;
			this.x = next;
			this.set(next > this.mid, false);
			this.paint();
		};

		this.onUp = (event, cancelled) => {
			const g = this.grip;
			if (!g || g.id !== event.pointerId) return;
			this.grip = null;
			this.dragging = false;
			this.el.removeAttribute('data-held');
			try {
				this.buttonEl.releasePointerCapture(event.pointerId);
			} catch (error) {
				// already released
			}
			if (cancelled) this.set(g.onAtPress, true);
			else if (!g.moved) this.set(!this.on, true);
			this.skipClick = true;
			this.skipTimer = setTimeout(() => {
				this.skipClick = false;
			}, 0);
			this.kick();
		};

		this.onClick = () => {
			if (this.skipClick) {
				this.skipClick = false;
				return;
			}
			this.set(!this.on, true);
		};

		this.onEnter = (event) => {
			if (event.pointerType !== 'mouse') return;
			this.hovered = true;
			this.kick();
		};

		this.onLeave = () => {
			this.hovered = false;
			this.kick();
		};

		this.onKeyDown = (event) => {
			if (event.key === 'Escape' && this.grip) this.onUp({ pointerId: this.grip.id }, true);
			if (event.key === ' ' || event.key === 'Enter') {
				event.preventDefault();
				this.set(!this.on, true);
			}
		};

		this.onInputChange = () => {
			const next = !!this.input.checked;
			if (next !== this.on) {
				this.on = next;
				this.syncAria();
				this.kick();
			}
		};

		this.buttonEl.addEventListener('pointerdown', this.onDown);
		this.buttonEl.addEventListener('pointermove', this.onMove);
		this.buttonEl.addEventListener('pointerup', (event) => this.onUp(event, false));
		this.buttonEl.addEventListener('pointercancel', (event) => this.onUp(event, true));
		this.buttonEl.addEventListener('pointerenter', this.onEnter);
		this.buttonEl.addEventListener('pointerleave', this.onLeave);
		this.buttonEl.addEventListener('keydown', this.onKeyDown);
		this.buttonEl.addEventListener('click', this.onClick);
		this.input.addEventListener('change', this.onInputChange);
	}

	/** write the state through to the app's checkbox */
	set(next, notify) {
		if (next === this.on) {
			this.kick();
			return;
		}
		this.on = next;
		this.input.checked = next;
		this.syncAria();
		this.kick();
		if (notify) {
			this.input.dispatchEvent(new Event('input', { bubbles: true }));
			this.input.dispatchEvent(new Event('change', { bubbles: true }));
			// the app also uses inline onclick handlers on its checkboxes
			if (typeof this.input.onclick === 'function') this.input.onclick({ target: this.input, type: 'click' });
		}
	}

	/** the mount tick calls this: the app sets input.checked directly */
	poll() {
		const next = !!this.input.checked;
		if (next !== this.on) {
			this.on = next;
			this.syncAria();
			this.kick();
		}
	}

	destroy() {
		this.destroyed = true;
		cancelAnimationFrame(this.raf);
		clearTimeout(this.skipTimer);
		this.input.classList.remove('ss-source');
		this.input.removeEventListener('change', this.onInputChange);
		if (this.el.parentNode) this.el.parentNode.removeChild(this.el);
	}
}
