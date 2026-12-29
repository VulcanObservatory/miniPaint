/*
 * Observatório do Vulcão — plugin and script engine.
 *
 * A plugin is a plain object:
 *   { id, name, version, author, description, run(api) }
 * or a script that calls VulcanPlugins.register({...}) (loaded from a URL).
 *
 * The api object is the only thing a plugin gets: it can run any menu command, read the
 * document, add a layer, export a file and save it. No access to internals is required,
 * so a plugin keeps working across miniPaint upgrades.
 *
 * MIT: miniPaint itself stays under its own MIT license and credit (Help > About).
 */

/* eslint-disable no-new-func */

import app from './../app.js';
import config from './../config.js';
import Dialog_class from './../libs/popup.js';
import { saveAs } from 'file-saver';
import builtin_plugins from './../plugins/index.js';

const STORAGE_DISABLED = 'vulcan_plugins_disabled';
const STORAGE_SOURCES = 'vulcan_plugin_sources';

var instance = null;

class Plugin_manager_class {

	constructor() {
		if (instance) {
			return instance;
		}
		instance = this;

		this.POP = new Dialog_class();
		this.plugins = [];
		this.disabled = this.read(STORAGE_DISABLED, []);
		this.sources = this.read(STORAGE_SOURCES, []);
		this._api = null;
	}

	init() {
		// scripts loaded from a URL call this
		window.VulcanPlugins = {
			register: (definition) => this.register(definition),
		};

		for (var i = 0; i < builtin_plugins.length; i++) {
			this.register(builtin_plugins[i]);
		}
		this.load_sources();
	}

	read(key, fallback) {
		try {
			var raw = localStorage.getItem(key);
			if (!raw) {
				return fallback;
			}
			return JSON.parse(raw);
		}
		catch (e) {
			return fallback;
		}
	}

	write(key, value) {
		try {
			localStorage.setItem(key, JSON.stringify(value));
		}
		catch (e) {
			// private mode: plugins stay for this session only
		}
	}

	register(definition) {
		if (!definition || typeof definition !== 'object' || !definition.id || typeof definition.run !== 'function') {
			return false;
		}
		var existing = this.get(definition.id);
		if (existing) {
			existing.name = definition.name || existing.name;
			existing.version = definition.version || existing.version;
			existing.author = definition.author || existing.author;
			existing.description = definition.description || existing.description;
			existing.run = definition.run;
			return true;
		}
		this.plugins.push({
			id: String(definition.id),
			name: String(definition.name || definition.id),
			version: String(definition.version || '0.0.0'),
			author: String(definition.author || ''),
			description: String(definition.description || ''),
			source: definition.source || 'builtin',
			run: definition.run,
		});
		return true;
	}

	get(id) {
		for (var i = 0; i < this.plugins.length; i++) {
			if (this.plugins[i].id === id) {
				return this.plugins[i];
			}
		}
		return null;
	}

	list() {
		return this.plugins.slice();
	}

	is_enabled(id) {
		return this.disabled.indexOf(id) === -1;
	}

	set_enabled(id, enabled) {
		var index = this.disabled.indexOf(id);
		if (enabled && index !== -1) {
			this.disabled.splice(index, 1);
		}
		else if (!enabled && index === -1) {
			this.disabled.push(id);
		}
		this.write(STORAGE_DISABLED, this.disabled);
	}

	run(id) {
		var plugin = this.get(id);
		if (!plugin) {
			throw new Error('Plugin not found: ' + id);
		}
		if (!this.is_enabled(id)) {
			throw new Error('Plugin is disabled: ' + plugin.name);
		}
		return plugin.run(this.api());
	}

	/**
	 * Everything a plugin may touch. Kept small on purpose.
	 */
	api() {
		if (this._api) {
			return this._api;
		}

		var _this = this;
		this._api = {
			version: (typeof VERSION !== 'undefined') ? VERSION : '',
			app: app,
			config: config,

			/** run any menu command, e.g. api.command('image/resize.resize') */
			command(target) {
				var parts = String(target).split('.');
				var module = app.GUI.modules[parts[0]];
				var method = parts[1];
				if (!module || typeof module[method] !== 'function') {
					throw new Error('Unknown command: ' + target);
				}
				return module[method].apply(module, Array.prototype.slice.call(arguments, 1));
			},

			notify(text, type) {
				type = type || 'success';
				if (window.alertify && typeof window.alertify[type] === 'function') {
					window.alertify[type](String(text));
				}
			},

			dialog(settings) {
				return _this.POP.show(settings);
			},

			get size() {
				return { width: config.WIDTH || 0, height: config.HEIGHT || 0 };
			},

			layers: {
				list() {
					return config.layers.map(function (layer) {
						return {
							id: layer.id,
							name: layer.name,
							type: layer.type,
							visible: layer.visible,
							opacity: layer.opacity,
							width: layer.width,
							height: layer.height,
						};
					});
				},
				active() {
					return config.layer;
				},
				select(id) {
					app.Layers.select(id);
				},
				add_image(image, name) {
					return app.FileOpen.add_image_layer(image, name || 'Plugin', {
						id: 'plugin_layer',
						title: 'Plugin: add layer',
					});
				},
			},

			/** flattened document as a Blob; type: PNG (default), JPG, WEBP, AVIF, TIFF, JSON, PSD */
			export_file(options) {
				return app.Embed.export(options || {});
			},

			open_document(source, options) {
				return app.Embed.open(source, options || {});
			},

			save_blob(blob, filename) {
				saveAs(blob, filename);
			},

			/** decode a blob into a drawable image */
			async image_from_blob(blob) {
				if (typeof createImageBitmap === 'function') {
					return await createImageBitmap(blob);
				}
				return await new Promise(function (resolve, reject) {
					var image = new Image();
					image.onload = function () { resolve(image); };
					image.onerror = reject;
					image.src = URL.createObjectURL(blob);
				});
			},

			set_swatches(colors) {
				config.swatches.default = colors.slice();
				if (app.GUI.GUI_colors && typeof app.GUI.GUI_colors.render_swatches === 'function') {
					app.GUI.GUI_colors.render_swatches();
				}
			},

			/** most used colors of an image, as hex strings */
			async palette_from_image(blob, count) {
				count = count || 8;
				var image = await this.image_from_blob(blob);
				var canvas = document.createElement('canvas');
				var scale = Math.min(1, 160 / Math.max(image.width, image.height));
				canvas.width = Math.max(1, Math.round(image.width * scale));
				canvas.height = Math.max(1, Math.round(image.height * scale));
				var ctx = canvas.getContext('2d');
				ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
				var data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
				var buckets = {};
				for (var i = 0; i < data.length; i += 4) {
					if (data[i + 3] < 128) {
						continue;
					}
					var key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
					if (!buckets[key]) {
						buckets[key] = { count: 0, r: 0, g: 0, b: 0 };
					}
					var bucket = buckets[key];
					bucket.count++;
					bucket.r += data[i];
					bucket.g += data[i + 1];
					bucket.b += data[i + 2];
				}
				var sorted = Object.keys(buckets).map(function (key) {
					var bucket = buckets[key];
					return {
						count: bucket.count,
						r: Math.round(bucket.r / bucket.count),
						g: Math.round(bucket.g / bucket.count),
						b: Math.round(bucket.b / bucket.count),
					};
				}).sort(function (a, b) { return b.count - a.count; });

				var picked = [];
				for (var j = 0; j < sorted.length && picked.length < count; j++) {
					var color = sorted[j];
					var far_enough = true;
					for (var k = 0; k < picked.length; k++) {
						var distance = Math.abs(picked[k].r - color.r) + Math.abs(picked[k].g - color.g) + Math.abs(picked[k].b - color.b);
						if (distance < 60) {
							far_enough = false;
							break;
						}
					}
					if (far_enough) {
						picked.push(color);
					}
				}
				return picked.map(function (color) {
					return '#' + [color.r, color.g, color.b].map(function (value) {
						var hex = value.toString(16);
						return hex.length === 1 ? '0' + hex : hex;
					}).join('');
				});
			},
		};

		return this._api;
	}

	/** install a plugin from a URL: the script must call VulcanPlugins.register({...}) */
	async install_from_url(url) {
		url = String(url || '').trim();
		if (!url) {
			throw new Error('Empty URL');
		}
		var response = await fetch(url, { cache: 'no-store' });
		if (!response.ok) {
			throw new Error('HTTP ' + response.status + ' for ' + url);
		}
		var code = await response.text();
		var before = this.plugins.length;
		var runner = new Function('VulcanPlugins', 'api', '"use strict";\n' + code);
		runner(window.VulcanPlugins, this.api());
		var added = this.plugins.length - before;
		if (added <= 0) {
			throw new Error('The script did not register any plugin (call VulcanPlugins.register).');
		}
		if (this.sources.indexOf(url) === -1) {
			this.sources.push(url);
			this.write(STORAGE_SOURCES, this.sources);
		}
		return added;
	}

	/** re-run every saved remote source; failures are reported, never fatal */
	async load_sources() {
		for (var i = 0; i < this.sources.length; i++) {
			try {
				await this.install_from_url(this.sources[i]);
			}
			catch (e) {
				// keep the editor usable: a broken plugin source must not block startup
				console.warn('plugin source failed: ' + this.sources[i], e);
			}
		}
	}

	forget_source(url) {
		var index = this.sources.indexOf(url);
		if (index !== -1) {
			this.sources.splice(index, 1);
			this.write(STORAGE_SOURCES, this.sources);
		}
	}
}

export default Plugin_manager_class;
