/**
 * Elastic slider - plain JS port of the ElasticSlider component.
 * Same motion model (spring fill, rubber-band stretch past the ends,
 * activation spring), same paint math, same DOM structure and class names.
 * No framework: it owns one range input and mirrors its value.
 */

const TAU = Math.PI * 2;
const DARK_INK = 'rgba(17, 17, 17, 0.86)';
const LIGHT_INK = 'rgba(255, 255, 255, 0.94)';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const rubber = (distance, limit) =>
	limit > 0 ? 2 * (1 / (1 + Math.exp(-distance / limit)) - 0.5) * limit : 0;

const prefersReduced = () =>
	typeof window !== 'undefined' && (window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false);

let probe = null;
const readColor = (text) => {
	const match = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(text || '');
	if (match) return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] === undefined ? 1 : Number(match[4])];
	if (typeof document === 'undefined') return null;
	if (!probe) {
		const canvas = document.createElement('canvas');
		canvas.width = 1;
		canvas.height = 1;
		probe = canvas.getContext('2d', { willReadFrequently: true });
	}
	if (!probe) return null;
	probe.clearRect(0, 0, 1, 1);
	probe.fillStyle = '#000000';
	probe.fillStyle = text;
	probe.fillRect(0, 0, 1, 1);
	const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
	return [r, g, b, a / 255];
};

const el = (tag, cls, parent) => {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	if (parent) parent.appendChild(node);
	return node;
};

export default class ElasticSlider {
	/**
	 * @param {HTMLInputElement} input source range input, kept in the DOM and in sync
	 * @param {object} options overrides of the component props
	 */
	constructor(input, options = {}) {
		this.input = input;
		const opts = {
			thickness: 6,
			activeThickness: 12,
			radius: undefined,
			restOpacity: 0.7,
			growOnHover: true,
			maxStretch: 50,
			bounce: 0.5,
			jumpToClick: true,
			wheel: true,
			valuePosition: 'bubble',
			ticks: false,
			thumb: false,
			fillFrom: undefined,
			formatValue: null,
			trackColor: undefined,
			rangeColor: undefined,
			contentColor: undefined,
			fillContentColor: 'auto',
			thumbColor: undefined,
			...options
		};
		this.opts = opts;

		const min = input.min === '' ? 0 : Number(input.min);
		const max = input.max === '' ? 100 : Number(input.max);
		const stepAttr = input.step === '' || input.step === 'any' ? 0 : Number(input.step);
		this.lo = Math.min(min, max);
		this.hi = Math.max(min, max);
		this.span = this.hi - this.lo || 1;
		this.step = stepAttr > 0 ? stepAttr : 0;
		this.origin = clamp(((opts.fillFrom ?? this.lo) - this.lo) / this.span, 0, 1);

		this.motion = {
			p: 0,
			vp: 0,
			target: 0,
			s: 0,
			vs: 0,
			side: 1,
			held: false,
			a: 0,
			va: 0,
			goal: 0,
			length: 0,
			dragging: false,
			hovered: false,
			focused: false,
			raf: 0,
			last: 0,
			ready: false
		};
		this.drag = null;
		this.destroyed = false;
		this.current = clamp(Number(input.value || this.lo), this.lo, this.hi);
		this.lastInputValue = input.value;

		this.build();
		this.bind();
		this.syncCurrent();
		this.observe();
		this.paint();
		this.refreshGoal();
	}

	build() {
		const o = this.opts;
		const root = el('div', 'elastic-slider');
		root.setAttribute('data-orientation', 'horizontal');
		const thumbSize = clamp(o.activeThickness + 6, 16, 28);
		root.style.setProperty('--elastic-slider-hit', `${Math.max(34, o.thickness, o.activeThickness)}px`);
		root.style.setProperty('--elastic-slider-pad', `${Math.max(8, Math.round(o.thickness * 0.32))}px`);
		root.style.setProperty('--elastic-slider-thumb-size', `${thumbSize}px`);
		root.style.setProperty('--elastic-slider-bubble-offset', `${o.activeThickness / 2 + 8}px`);
		if (o.trackColor) root.style.setProperty('--elastic-slider-track', o.trackColor);
		if (o.rangeColor) root.style.setProperty('--elastic-slider-range', o.rangeColor);
		if (o.contentColor) root.style.setProperty('--elastic-slider-content', o.contentColor);
		if (o.thumbColor) root.style.setProperty('--elastic-slider-thumb', o.thumbColor);
		if (o.radius !== undefined) root.style.setProperty('--elastic-slider-radius', `${o.radius}px`);

		const body = el('div', 'elastic-slider__body', root);
		const hit = el('div', 'elastic-slider__hit', body);
		hit.setAttribute('role', 'slider');
		hit.tabIndex = 0;
		hit.setAttribute('aria-label', this.input.getAttribute('aria-label') || this.input.title || 'Slider');
		hit.setAttribute('aria-valuemin', String(this.lo));
		hit.setAttribute('aria-valuemax', String(this.hi));
		const track = el('div', 'elastic-slider__track', hit);
		const range = el('div', 'elastic-slider__range', track);
		const thumb = o.thumb ? el('span', 'elastic-slider__thumb', hit) : null;
		const bubble = el('span', 'elastic-slider__bubble', hit);
		const bubbleText = el('span', 'elastic-slider__bubble-text', bubble);

		this.el = root;
		this.bodyEl = body;
		this.hitEl = hit;
		this.trackEl = track;
		this.rangeEl = range;
		this.thumbEl = thumb;
		this.bubbleEl = bubble;
		this.bubbleTextEl = bubbleText;

		// the source input stays in the DOM (app code reads/writes it), just out of sight
		this.input.classList.add('vo-es-source');
		this.input.setAttribute('tabindex', '-1');
		this.input.setAttribute('aria-hidden', 'true');
		this.input.parentNode.insertBefore(root, this.input.nextSibling);
	}

	bind() {
		this.onPointerDown = (event) => {
			if (event.button !== 0) return;
			const hit = this.hitEl;
			hit.setPointerCapture(event.pointerId);
			this.drag = {
				id: event.pointerId,
				origin: this.along(event),
				from: this.opts.jumpToClick ? null : this.motion.target
			};
			this.motion.dragging = true;
			hit.setAttribute('data-dragging', '');
			this.refreshGoal();
			if (this.opts.jumpToClick) {
				this.commit(this.snap(this.lo + clamp(this.along(event) / Math.max(1, this.motion.length), 0, 1) * this.span));
			}
		};
		this.onPointerMove = (event) => {
			if (!this.drag || this.drag.id !== event.pointerId) return;
			this.follow(event);
		};
		this.onRelease = () => {
			if (!this.drag) return;
			this.drag = null;
			this.motion.dragging = false;
			this.motion.held = false;
			this.hitEl.removeAttribute('data-dragging');
			this.refreshGoal();
			this.emit('change');
		};
		this.onKeyDown = (event) => {
			const unit = this.step || this.span / 100;
			const large = Math.max(unit, this.span / 10);
			const now = this.current;
			const keys = {
				ArrowRight: now + unit,
				ArrowUp: now + unit,
				ArrowLeft: now - unit,
				ArrowDown: now - unit,
				PageUp: now + large,
				PageDown: now - large,
				Home: this.lo,
				End: this.hi
			};
			if (!(event.key in keys)) return;
			event.preventDefault();
			const wanted = keys[event.key];
			const next = this.snap(wanted);
			if (next === now) {
				if (wanted !== now) this.bump(wanted > now ? 1 : -1);
				return;
			}
			this.commit(next);
			this.emit('change');
		};
		this.onEnter = () => {
			this.motion.hovered = true;
			this.autoInk();
			this.refreshGoal();
		};
		this.onLeave = () => {
			this.motion.hovered = false;
			this.refreshGoal();
		};
		this.onFocus = () => {
			this.motion.focused = this.hitEl.matches(':focus-visible');
			this.refreshGoal();
		};
		this.onBlur = () => {
			this.motion.focused = false;
			this.refreshGoal();
		};
		this.onWheel = (event) => {
			if (!this.opts.wheel) return;
			event.preventDefault();
			const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? -event.deltaY : event.deltaX;
			if (!delta) return;
			const amount = this.step ? Math.sign(delta) * this.step : (delta * this.span) / 800;
			const next = this.snap(this.current + amount);
			if (next === this.current) {
				this.bump(Math.sign(delta));
				return;
			}
			this.commit(next);
			this.emit('input');
			clearTimeout(this.wheelTimer);
			this.wheelTimer = setTimeout(() => this.emit('change'), 200);
		};
		this.onInputEvent = () => this.syncFromInput();

		const hit = this.hitEl;
		hit.addEventListener('pointerdown', this.onPointerDown);
		hit.addEventListener('pointermove', this.onPointerMove);
		hit.addEventListener('pointerup', this.onRelease);
		hit.addEventListener('pointercancel', this.onRelease);
		hit.addEventListener('lostpointercapture', this.onRelease);
		hit.addEventListener('keydown', this.onKeyDown);
		hit.addEventListener('focus', this.onFocus);
		hit.addEventListener('blur', this.onBlur);
		hit.addEventListener('wheel', this.onWheel, { passive: false });
		this.el.addEventListener('pointerenter', this.onEnter);
		this.el.addEventListener('pointerleave', this.onLeave);
		this.input.addEventListener('input', this.onInputEvent);
		this.input.addEventListener('change', this.onInputEvent);
	}

	/* ---- value plumbing ---- */

	snap(raw) {
		let next = clamp(raw, this.lo, this.hi);
		if (this.step) next = clamp(this.lo + Math.round((next - this.lo) / this.step) * this.step, this.lo, this.hi);
		return Number(next.toFixed(10));
	}

	commit(next) {
		this.motion.target = (next - this.lo) / this.span;
		this.kick();
		if (next === this.current) return;
		this.current = next;
		this.input.value = String(next);
		this.paintLabel();
	}

	/** dispatch on the source input so every existing listener keeps working */
	emit(type) {
		this.input.dispatchEvent(new Event(type, { bubbles: true }));
	}

	syncFromInput() {
		const raw = Number(this.input.value);
		this.lastInputValue = this.input.value;
		if (!isFinite(raw) || raw === this.current) return;
		this.current = clamp(raw, this.lo, this.hi);
		const fraction = (this.current - this.lo) / this.span;
		if (!this.motion.dragging) this.motion.target = fraction;
		this.kick();
		this.paintLabel();
	}

	syncCurrent() {
		const m = this.motion;
		const fraction = (this.current - this.lo) / this.span;
		if (!m.dragging) m.target = fraction;
		if (!m.ready) {
			m.ready = true;
			m.p = fraction;
			this.paint();
			this.paintLabel();
			return;
		}
		this.kick();
	}

	/** called by the mount tick: app code often assigns input.value directly */
	poll() {
		if (this.input.value !== this.lastInputValue) this.syncFromInput();
	}

	setBounds() {
		const min = this.input.min === '' ? 0 : Number(this.input.min);
		const max = this.input.max === '' ? 100 : Number(this.input.max);
		const lo = Math.min(min, max);
		const hi = Math.max(min, max);
		if (lo === this.lo && hi === this.hi) return;
		this.lo = lo;
		this.hi = hi;
		this.span = this.hi - this.lo || 1;
		this.current = clamp(Number(this.input.value || this.lo), this.lo, this.hi);
		this.hitEl.setAttribute('aria-valuemin', String(this.lo));
		this.hitEl.setAttribute('aria-valuemax', String(this.hi));
		this.syncCurrent();
	}

	label() {
		if (this.opts.formatValue) return this.opts.formatValue(this.current);
		const step = this.step;
		if (step) {
			const text = String(step);
			const decimals = text.includes('.') ? text.split('.')[1].length : 0;
			return this.current.toFixed(decimals);
		}
		return String(Math.round(this.current));
	}

	paintLabel() {
		if (this.bubbleTextEl) this.bubbleTextEl.textContent = this.label();
		this.hitEl.setAttribute('aria-valuenow', String(this.current));
		this.hitEl.setAttribute('aria-valuetext', this.label());
	}

	/* ---- physics (same constants as the component) ---- */

	follow(event) {
		const d = this.drag;
		if (!d) return;
		const m = this.motion;
		const length = Math.max(1, m.length);
		const position = this.along(event);
		const fraction = d.from === null ? position / length : d.from + (position - d.origin) / length;
		const over = fraction < 0 ? -fraction * length : fraction > 1 ? (fraction - 1) * length : 0;
		if (over > 0 && this.opts.maxStretch > 0) {
			const side = fraction < 0 ? -1 : 1;
			m.held = true;
			m.side = side;
			m.s = rubber(over, this.opts.maxStretch);
			m.vs = 0;
		} else if (m.held) {
			m.held = false;
		}
		this.commit(this.snap(this.lo + clamp(fraction, 0, 1) * this.span));
		this.emit('input');
	}

	bump(side) {
		const m = this.motion;
		if (!this.opts.maxStretch || m.held || Math.abs(m.vs) > 40 || Math.abs(m.s) > 2) return;
		m.side = side;
		m.vs = this.opts.maxStretch * 5.5;
		this.kick();
	}

	refreshGoal() {
		const m = this.motion;
		m.goal = (m.hovered && this.opts.growOnHover) || m.dragging || m.focused ? 1 : 0;
		this.kick();
	}

	autoInk() {
		if (this.opts.fillContentColor !== 'auto') return;
		const color = readColor(getComputedStyle(this.rangeEl).backgroundColor);
		const ink =
			!color || color[3] < 0.5
				? 'inherit'
				: (0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2]) / 255 > 0.55
					? DARK_INK
					: LIGHT_INK;
		this.el.style.setProperty('--elastic-slider-fill-content', ink);
	}

	kick() {
		const m = this.motion;
		if (m.raf || this.destroyed || typeof window === 'undefined') return;
		m.last = performance.now();
		m.raf = requestAnimationFrame((now) => this.frame(now));
	}

	frame(now) {
		const m = this.motion;
		m.raf = 0;
		const elapsed = clamp((now - m.last) / 1000, 0, 1 / 20);
		m.last = now;
		if (prefersReduced()) {
			m.p = m.target;
			m.vp = 0;
			if (!m.held) {
				m.s = 0;
				m.vs = 0;
			}
			m.a = m.goal;
			m.va = 0;
		} else {
			const steps = Math.max(1, Math.ceil(elapsed / (1 / 240)));
			const dt = elapsed / steps;
			const fillOmega = TAU / (m.dragging ? 0.09 : 0.3);
			const fillZeta = m.dragging ? 1 : 0.86;
			const stretchOmega = TAU / 0.42;
			const stretchZeta = 1 - 0.9 * this.opts.bounce;
			const activeOmega = TAU / 0.32;
			for (let i = 0; i < steps; i++) {
				m.vp += (-fillOmega * fillOmega * (m.p - m.target) - 2 * fillZeta * fillOmega * m.vp) * dt;
				m.p += m.vp * dt;
				if (!m.held) {
					m.vs += (-stretchOmega * stretchOmega * m.s - 2 * stretchZeta * stretchOmega * m.vs) * dt;
					m.s += m.vs * dt;
				}
				m.va += (-activeOmega * activeOmega * (m.a - m.goal) - 2 * 0.9 * activeOmega * m.va) * dt;
				m.a += m.va * dt;
			}
		}
		const settled =
			Math.abs(m.p - m.target) < 0.0004 &&
			Math.abs(m.vp) < 0.002 &&
			(m.held || (Math.abs(m.s) < 0.05 && Math.abs(m.vs) < 0.5)) &&
			Math.abs(m.a - m.goal) < 0.002 &&
			Math.abs(m.va) < 0.005;
		if (settled) {
			m.p = m.target;
			m.vp = 0;
			m.a = m.goal;
			m.va = 0;
			if (!m.held) {
				m.s = 0;
				m.vs = 0;
			}
		}
		this.paint();
		if ((!settled || m.dragging) && !this.destroyed) m.raf = requestAnimationFrame((next) => this.frame(next));
	}

	paint() {
		const m = this.motion;
		const o = this.opts;
		const thick = o.thickness + (o.activeThickness - o.thickness) * m.a;
		const track = this.trackEl;
		track.style.height = `${thick.toFixed(2)}px`;
		track.style.setProperty('--elastic-slider-reveal', clamp((thick - 14) / 10, 0, 1).toFixed(3));
		const length = Math.max(1, m.length);
		const along = 1 + m.s / length;
		const across = 1 - 0.22 * clamp(m.s / Math.max(1, o.maxStretch), -1, 1);
		const atEnd = m.side > 0;
		track.style.transformOrigin = atEnd ? '0% 50%' : '100% 50%';
		track.style.transform = `scale(${along.toFixed(4)}, ${across.toFixed(4)})`;
		track.style.setProperty('--elastic-slider-unscale', `scale(${(1 / along).toFixed(4)}, ${(1 / across).toFixed(4)})`);
		const p = clamp(m.p, 0, 1);
		const from = (Math.min(this.origin, p) * 100).toFixed(3);
		const to = ((1 - Math.max(this.origin, p)) * 100).toFixed(3);
		const round = (o.radius ?? thick / 2).toFixed(2);
		this.rangeEl.style.clipPath = `inset(0 ${to}% 0 ${from}% round ${round}px)`;
		const position = atEnd ? p * length * along : length - (1 - p) * length * along;
		const shift = `translate3d(${position.toFixed(2)}px, 0, 0)`;
		if (this.thumbEl) this.thumbEl.style.transform = `${shift} scale(${(1 + 0.12 * m.a).toFixed(3)})`;
		this.bubbleEl.style.transform = `${shift} translate(-50%, 0) scale(${(0.7 + 0.3 * m.a).toFixed(3)})`;
		this.bubbleEl.style.opacity = clamp(m.a * 1.4 - 0.2, 0, 1).toFixed(3);
		this.bodyEl.style.opacity = o.restOpacity < 1 ? (o.restOpacity + (1 - o.restOpacity) * m.a).toFixed(3) : '';
	}

	along(event) {
		const rect = this.hitEl.getBoundingClientRect();
		return event.clientX - rect.left;
	}

	observe() {
		const measure = () => {
			this.motion.length = this.hitEl.clientWidth;
			this.paint();
		};
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		this.observer = new ResizeObserver(measure);
		this.observer.observe(this.hitEl);
	}

	destroy() {
		this.destroyed = true;
		cancelAnimationFrame(this.motion.raf);
		if (this.observer) this.observer.disconnect();
		clearTimeout(this.wheelTimer);
		this.input.classList.remove('vo-es-source');
		this.input.removeEventListener('input', this.onInputEvent);
		this.input.removeEventListener('change', this.onInputEvent);
		if (this.el.parentNode) this.el.parentNode.removeChild(this.el);
	}
}
