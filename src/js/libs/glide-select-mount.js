/**
 * Mounts GlideSelect on every <select> in the app and keeps doing it as miniPaint
 * re-renders the toolbar, menus and dialogs.
 */
import GlideSelect from './glide-select.js';

const mounted = new WeakMap();
let observer = null;
let tick = null;
let started = false;

function shouldMount(select) {
	if (!(select instanceof HTMLSelectElement)) return false;
	if (mounted.has(select)) return false;
	if (select.multiple) return false;
	if (select.size && Number(select.size) > 1) return false;
	if (select.dataset.gsSkip === '1') return false;
	if (select.closest('.gs-root')) return false;
	// needs options to be worth a custom control
	if (!select.options || select.options.length === 0) return false;
	return true;
}

function mountAll(root) {
	const scope = root && root.querySelectorAll ? root : document;
	const selects = scope.querySelectorAll('select');
	for (const select of selects) {
		if (!shouldMount(select)) continue;
		try {
			mounted.set(select, new GlideSelect(select, { size: 'md' }));
		} catch (error) {
			console.warn('glide select mount failed', error);
		}
	}
}

function poll() {
	document.querySelectorAll('select.gs-source').forEach((select) => {
		const control = mounted.get(select);
		if (!control) return;
		if (!select.isConnected) {
			mounted.delete(select);
			return;
		}
		control.poll();
	});
}

export function startGlideSelects() {
	if (started) return;
	started = true;
	mountAll(document);
	if (typeof MutationObserver !== 'undefined') {
		observer = new MutationObserver((records) => {
			for (const record of records) {
				record.addedNodes.forEach((node) => {
					if (node.nodeType !== 1) return;
					if (node.matches && node.matches('select')) mountAll(node.parentNode || document);
					else if (node.querySelector && node.querySelector('select')) mountAll(node);
				});
			}
		});
		observer.observe(document.body, { childList: true, subtree: true });
	}
	tick = setInterval(poll, 300);
}

export function stopGlideSelects() {
	if (observer) observer.disconnect();
	observer = null;
	clearInterval(tick);
	tick = null;
	started = false;
}

export { GlideSelect };
