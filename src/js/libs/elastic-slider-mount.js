/**
 * Mounts ElasticSlider on every range input in the app, and keeps doing it
 * as miniPaint re-renders tool options, popups and panels.
 */
import ElasticSlider from './elastic-slider.js';

const mounted = new WeakMap();
let observer = null;
let tick = null;
let started = false;

const SKIP = ['vo-es-source'];

function shouldMount(input) {
	if (!(input instanceof HTMLInputElement)) return false;
	if (input.type !== 'range') return false;
	if (mounted.has(input)) return false;
	if (input.closest('.vo-es-skip')) return false;
	if (input.dataset.esSkip === '1') return false;
	return true;
}

function mountAll(root) {
	const scope = root && root.querySelectorAll ? root : document;
	const inputs = scope.querySelectorAll('input[type="range"]');
	for (const input of inputs) {
		if (!shouldMount(input)) continue;
		if (SKIP.some((cls) => input.classList.contains(cls))) continue;
		try {
			const slider = new ElasticSlider(input, { wheel: true, valuePosition: 'bubble' });
			mounted.set(input, slider);
		} catch (error) {
			// never break the app because of a slider
			console.warn('elastic slider mount failed', error);
		}
	}
}

function unmountGone() {
	// sliders whose source input left the DOM are torn down by the element itself
	document.querySelectorAll('.elastic-slider').forEach((node) => {
		if (!node.isConnected) node.remove();
	});
}

function poll() {
	document.querySelectorAll('input[type="range"].vo-es-source').forEach((input) => {
		const slider = mounted.get(input);
		if (!slider) return;
		if (!input.isConnected) {
			mounted.delete(input);
			return;
		}
		slider.setBounds();
		slider.poll();
	});
}

export function startElasticSliders() {
	if (started) return;
	started = true;
	mountAll(document);
	if (typeof MutationObserver !== 'undefined') {
		observer = new MutationObserver((records) => {
			for (const record of records) {
				record.addedNodes.forEach((node) => {
					if (node.nodeType !== 1) return;
					if (node.matches && node.matches('input[type="range"]')) mountAll(node.parentNode || document);
					else if (node.querySelector && node.querySelector('input[type="range"]')) mountAll(node);
				});
			}
		});
		observer.observe(document.body, { childList: true, subtree: true });
	}
	tick = setInterval(() => {
		poll();
		unmountGone();
	}, 250);
}

export function stopElasticSliders() {
	if (observer) observer.disconnect();
	observer = null;
	clearInterval(tick);
	tick = null;
	started = false;
}

export { ElasticSlider };
