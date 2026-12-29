/**
 * Mounts SquishSwitch on the app's standalone toggles.
 * Dense lists keep the compact Vulcanic checkbox: a 44x24 switch would break their rows.
 */
import SquishSwitch from './squish-switch.js';

const mounted = new WeakMap();
let observer = null;
let tick = null;
let started = false;

function shouldMount(input) {
	if (!(input instanceof HTMLInputElement)) return false;
	if (input.type !== 'checkbox') return false;
	if (mounted.has(input)) return false;
	if (input.dataset.switchSkip === '1') return false;
	if (input.closest('.ss-root')) return false;
	if (input.disabled) return false;
	// standalone toggles: anything inside a dialog, or an option row of its own
	return !!(input.closest('.popup') || input.closest('td.checkbox') || input.closest('.ui_input_group'));
}

function mountAll(root) {
	const scope = root && root.querySelectorAll ? root : document;
	for (const input of scope.querySelectorAll('input[type="checkbox"]')) {
		if (!shouldMount(input)) continue;
		try {
			mounted.set(input, new SquishSwitch(input, { width: 40, height: 22 }));
		} catch (error) {
			console.warn('squish switch mount failed', error);
		}
	}
}

function poll() {
	document.querySelectorAll('input[type="checkbox"].ss-source').forEach((input) => {
		const control = mounted.get(input);
		if (!control) return;
		if (!input.isConnected) {
			mounted.delete(input);
			return;
		}
		control.poll();
	});
}

export function startSquishSwitches() {
	if (started) return;
	started = true;
	mountAll(document);
	if (typeof MutationObserver !== 'undefined') {
		observer = new MutationObserver((records) => {
			for (const record of records) {
				record.addedNodes.forEach((node) => {
					if (node.nodeType !== 1) return;
					if (node.matches && node.matches('input[type="checkbox"]')) mountAll(node.parentNode || document);
					else if (node.querySelector && node.querySelector('input[type="checkbox"]')) mountAll(node);
				});
			}
		});
		observer.observe(document.body, { childList: true, subtree: true });
	}
	tick = setInterval(poll, 300);
}

export function stopSquishSwitches() {
	if (observer) observer.disconnect();
	observer = null;
	clearInterval(tick);
	tick = null;
	started = false;
}

export { SquishSwitch };
