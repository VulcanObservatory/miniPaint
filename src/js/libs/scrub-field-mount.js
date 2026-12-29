/**
 * Mounts ScrubField on every number input in the app, and keeps doing it as miniPaint
 * re-renders the toolbar, menus and dialogs.
 */
import ScrubField from './scrub-field.js';

const mounted = new WeakMap();
let observer = null;
let tick = null;
let started = false;

function shouldMount(input) {
	if (!(input instanceof HTMLInputElement)) return false;
	if (input.type !== 'number') return false;
	if (mounted.has(input)) return false;
	if (input.dataset.scrubSkip === '1') return false;
	if (input.closest('.scrub')) return false;
	if (input.disabled || input.readOnly) return false;
	// toolbar fields often carry no min/max. They still get scrub, with bounds wide
	// enough that a real value is never clamped by a drag.
	if (input.getAttribute('min') === null) input.setAttribute('min', '0');
	if (input.getAttribute('max') === null) {
		const value = Number(input.value);
		const room = Number.isFinite(value) && value > 0 ? value * 4 : 1000;
		input.setAttribute('max', String(Math.max(1000, Math.round(room))));
	}
	return true;
}

function mountAll(root) {
	const scope = root && root.querySelectorAll ? root : document;
	for (const input of scope.querySelectorAll('input[type="number"]')) {
		if (!shouldMount(input)) continue;
		try {
			mounted.set(input, new ScrubField(input, { size: 'sm' }));
		} catch (error) {
			console.warn('scrub field mount failed', error);
		}
	}
}

function poll() {
	document.querySelectorAll('input[type="number"].scrub-input').forEach((input) => {
		const field = mounted.get(input);
		if (!field) return;
		if (!input.isConnected) {
			mounted.delete(input);
			return;
		}
		field.setBounds();
		field.poll();
	});
}

export function startScrubFields() {
	if (started) return;
	started = true;
	mountAll(document);
	if (typeof MutationObserver !== 'undefined') {
		observer = new MutationObserver((records) => {
			for (const record of records) {
				record.addedNodes.forEach((node) => {
					if (node.nodeType !== 1) return;
					if (node.matches && node.matches('input[type="number"]')) mountAll(node.parentNode || document);
					else if (node.querySelector && node.querySelector('input[type="number"]')) mountAll(node);
				});
			}
		});
		observer.observe(document.body, { childList: true, subtree: true });
	}
	tick = setInterval(poll, 300);
}

export function stopScrubFields() {
	if (observer) observer.disconnect();
	observer = null;
	clearInterval(tick);
	tick = null;
	started = false;
}

export { ScrubField };
