/*
 * Built-in plugins of the Observatório do Vulcão build of miniPaint.
 * Each one is also a working example of the plugin api (see core/plugin-manager.js).
 */

import export_presets from './export-presets.js';
import palette from './palette.js';
import pixel_art from './pixel-art.js';
import watermark from './watermark.js';
import python from './python.js';

export default [
	export_presets,
	palette,
	pixel_art,
	watermark,
	python,
];
