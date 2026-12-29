import app from './../../app.js';
import config from './../../config.js';
import GIMP_PRELUDE from './../../libs/gimp-compat.js';

/**
 * Python: run a script against the active layer with Pyodide (CPython in WebAssembly).
 *
 * The layer goes in as a PIL image in the variable `img`; whatever the script leaves in `out`
 * (or `img` itself when the script edits it in place) comes back as a new layer. Pillow and numpy
 * are loaded on demand, and the whole runtime is fetched the first time the panel runs a script.
 */

const PYODIDE_VERSION = 'v314.0.8';
const PYODIDE_CDN = 'https://cdn.jsdelivr.net/pyodide/' + PYODIDE_VERSION + '/full/';
// The runtime is mirrored next to the app (tools/vulcan/fetch-pyodide.sh) so a first run does not
// depend on a CDN; if the mirror is missing the CDN still works.
const PYODIDE_LOCAL = 'pyodide/';

const SAMPLE = `# img: PIL.Image da camada ativa. Deixe o resultado em out.
from PIL import ImageEnhance
out = ImageEnhance.Brightness(img).enhance(1.2)
`;

const GIMP_SAMPLE = `# modo GIMP: pdb.* e gimpfu, sobre a camada ativa (gimp_image)
drawable = pdb.gimp_image_get_active_layer(gimp_image)
pdb.gimp_drawable_brightness_contrast(drawable, 0.1, 0.15)
pdb.gimp_drawable_desaturate(drawable, 1)
`;


/** A GIMP plugin script imports gimpfu (or the pdb); the shim only applies in GIMP mode. */
function wants_gimp_mode(code) {
	return /(^|\n)\s*(import\s+gimpfu|from\s+gimpfu\s+import|import\s+gimp\b)/.test(String(code || ''));
}

class Tools_python_class {

	constructor() {
		this.pyodide = null;
		this.loading = null;
		// handle for the review harness, the same way app.js exposes the editor
		window.VulcanPython = this;
	}

	python() {
		this.build();
		this.panel.classList.add('vo-open');
		this.editor.focus();
	}

	build() {
		if (this.panel) {
			return;
		}
		var panel = document.createElement('div');
		panel.className = 'vo-python';
		panel.innerHTML = ''
			+ '<div class="vo-python-panel">'
			+ '<div class="vo-panel-head"><span class="vo-panel-title">Python</span>'
			+ '<button type="button" class="vo-panel-close" aria-label="Fechar">&times;</button></div>'
			+ '<div class="vo-python-note">Roda na sua maquina, sem servidor. <code>img</code> e a camada ativa; deixe o resultado em <code>out</code>.</div>'
			+ '<textarea class="vo-python-code" spellcheck="false"></textarea>'
			+ '<div class="vo-python-actions">'
			+ '<button type="button" class="vo-python-run">Rodar</button>'
			+ '<button type="button" class="vo-python-sample">Exemplo</button>'
			+ '<label class="vo-python-gimp"><input type="checkbox" class="vo-python-gimp-toggle"> modo GIMP (pdb)</label>'
			+ '<span class="vo-python-status"></span>'
			+ '</div>'
			+ '<pre class="vo-python-out"></pre>'
			+ '</div>';
		document.body.appendChild(panel);
		this.panel = panel;
		this.editor = panel.querySelector('.vo-python-code');
		this.out = panel.querySelector('.vo-python-out');
		this.status = panel.querySelector('.vo-python-status');
		this.run_button = panel.querySelector('.vo-python-run');
		this.editor.value = SAMPLE;

		panel.querySelector('.vo-panel-close').addEventListener('click', () => this.close());
		panel.addEventListener('click', (event) => {
			if (event.target === panel) {
				this.close();
			}
		});
		this.gimp_toggle = panel.querySelector('.vo-python-gimp-toggle');
		panel.querySelector('.vo-python-sample').addEventListener('click', () => {
			this.editor.value = this.gimp_toggle.checked ? GIMP_SAMPLE : SAMPLE;
		});
		this.gimp_toggle.addEventListener('change', () => {
			this.editor.value = this.gimp_toggle.checked ? GIMP_SAMPLE : SAMPLE;
		});
		this.run_button.addEventListener('click', () => this.run());
	}

	close() {
		this.panel.classList.remove('vo-open');
	}

	log(text) {
		this.out.textContent = text;
	}

	async ensure_pyodide() {
		if (this.pyodide) {
			return this.pyodide;
		}
		if (!this.loading) {
			this.loading = (async () => {
				this.status.textContent = 'Baixando Python...';
				var base = await this.pick_base();
				this.base = base;
				await this.load_script(base + 'pyodide.js');
				/* global loadPyodide */
				var pyodide = await loadPyodide({indexURL: base});
				this.status.textContent = 'Carregando Pillow e numpy...';
				await pyodide.loadPackage(['pillow', 'numpy']);
				this.pyodide = pyodide;
				this.status.textContent = 'Pronto.';
				return pyodide;
			})();
		}
		return this.loading;
	}

	/**
	 * local mirror when it is there, CDN otherwise
	 */
	async pick_base() {
		try {
			var res = await fetch(PYODIDE_LOCAL + 'pyodide-lock.json', {method: 'HEAD'});
			if (res && res.ok) {
				return PYODIDE_LOCAL;
			}
		}
		catch (error) {
			// no mirror on this deploy
		}
		return PYODIDE_CDN;
	}

	load_script(url) {
		return new Promise((resolve, reject) => {
			if (document.querySelector('script[data-pyodide]')) {
				resolve();
				return;
			}
			var script = document.createElement('script');
			script.src = url;
			script.dataset.pyodide = '1';
			script.onload = () => resolve();
			script.onerror = () => reject(new Error('nao foi possivel baixar o Python'));
			document.head.appendChild(script);
		});
	}

	/**
	 * active layer as a png data url, or null
	 */
	layer_png() {
		// the editor's own export of the active layer, so masks and effects are already applied
		var canvas = app.Layers.convert_layer_to_canvas();
		if (!canvas || !canvas.toDataURL) {
			return null;
		}
		return canvas.toDataURL('image/png');
	}

	async run() {
		if (this.running) {
			return;
		}
		var data_url = this.layer_png();
		if (!data_url) {
			this.log('Abra uma imagem e selecione uma camada.');
			return;
		}
		this.log('');
		// A pasted GIMP plugin turns GIMP mode on by itself, so "from gimpfu import *" does not fail
		// with ModuleNotFoundError just because the checkbox was off.
		if (!this.gimp_toggle.checked && wants_gimp_mode(this.editor.value)) {
			this.gimp_toggle.checked = true;
			this.log('Script de plugin GIMP detectado: modo GIMP (pdb) ligado automaticamente.');
		}
		// The runtime is 17 MB. It is downloaded only here, on the first Run, never at app load or
		// when the panel opens, and it stays loaded for every run after this one.
		var first_run = !this.pyodide;
		this.running = true;
		if (first_run) {
			// the app's reset.css hides disabled buttons, so the busy state is a class
			this.run_button.classList.add('vo-busy');
			this.run_button.textContent = 'Baixando...';
			this.status.textContent = 'Primeira vez: baixando Python (17 MB)...';
		}
		try {
			var pyodide = await this.ensure_pyodide();
			if (first_run) {
				this.run_button.classList.remove('vo-busy');
				this.run_button.textContent = 'Rodar';
			}
			this.status.textContent = 'Rodando...';
			var base64 = data_url.split(',')[1];
			pyodide.globals.set('IMG_B64', base64);
			pyodide.globals.set('USER_CODE', this.editor.value);
			pyodide.globals.set('GIMP_PRELUDE', this.gimp_toggle.checked ? GIMP_PRELUDE : '');
			await pyodide.runPythonAsync(`
import io, base64, traceback
from PIL import Image
img = Image.open(io.BytesIO(base64.b64decode(IMG_B64)))
if GIMP_PRELUDE:
    exec(GIMP_PRELUDE, globals())
    gimp_image = gimp_image_from_pil(img)
exec(USER_CODE, globals())
if globals().get('out') is not None:
    _out = out
elif 'gimp_image' in globals() and gimp_image is not None:
    _out = gimp_image_to_pil(gimp_image)
else:
    _out = img
buf = io.BytesIO()
_out.convert('RGBA').save(buf, format='PNG')
RESULT_B64 = base64.b64encode(buf.getvalue()).decode()
`);
			var result = pyodide.globals.get('RESULT_B64');
			await this.add_layer(result);
			this.status.textContent = 'Pronto. Nova camada criada.';
			this.running = false;
		}
		catch (error) {
			this.status.textContent = 'Erro.';
			if (/No module named '?gimpfu'?/.test(String(error))) {
				this.log('Este script e um plugin GIMP (importa gimpfu). Ligue "modo GIMP (pdb)" e rode de novo.');
			}
			this.running = false;
			this.run_button.classList.remove('vo-busy');
			this.run_button.textContent = 'Rodar';
			this.log(String(error));
		}
	}

	async add_layer(base64) {
		var image = await new Promise((resolve, reject) => {
			var img = new Image();
			img.onload = () => resolve(img);
			img.onerror = () => reject(new Error('resultado invalido'));
			img.src = 'data:image/png;base64,' + base64;
		});
		var canvas = document.createElement('canvas');
		canvas.width = image.naturalWidth;
		canvas.height = image.naturalHeight;
		canvas.getContext('2d').drawImage(image, 0, 0);
		app.State.do_action(new app.Actions.Insert_layer_action({
			name: 'python.png',
			x: 0,
			y: 0,
			width: canvas.width,
			height: canvas.height,
			width_original: canvas.width,
			height_original: canvas.height,
			type: 'image',
			data: canvas,
		}, false));
	}

}

export default Tools_python_class;
