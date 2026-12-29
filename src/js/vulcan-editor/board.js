/**
 * Vulcanic Editor - board mode
 *
 * The board is Excalidraw, loaded on demand: React and Excalidraw live in their own
 * chunk, so the raster mode never pays for them. Mounting is done with
 * React.createElement on purpose - the build has no JSX preset and does not need one.
 */
let state = null;

export async function mount_board(container, options) {
	const React = (await import('react')).default;
	const { createRoot } = await import('react-dom/client');
	const Exc = await import('@excalidraw/excalidraw');
	await import('@excalidraw/excalidraw/index.css');

	if (state != null) {
		return state;
	}

	const root = createRoot(container);
	const handle = {
		root: root,
		api: null,
		exc: Exc,
		ready: null,
	};
	handle.ready = new Promise((resolve) => {
		handle.resolve_ready = resolve;
	});

	const theme = document.body.classList.contains('theme-light') ? 'light' : 'dark';
	root.render(React.createElement(Exc.Excalidraw, {
		initialData: options.initialData || null,
		theme: theme,
		name: 'Vulcanic Editor',
		UIOptions: {
			canvasActions: {
				loadScene: false,
				saveToActiveFile: false,
				export: { saveFileToDisk: true },
			},
		},
		excalidrawAPI: (api) => {
			handle.api = api;
			handle.resolve_ready(api);
			if (options.on_ready) {
				options.on_ready(api, Exc);
			}
		},
		onChange: (elements, app_state, files) => {
			if (options.on_change) {
				options.on_change(elements, app_state, files);
			}
		},
	}));

	state = handle;
	return handle;
}

/**
 * Puts the raster document inside the board as one image element: the board is
 * infinite, the image sits at the document origin, it can be scaled but its
 * position is restored if it gets dragged away.
 */
export async function set_raster_image(api, data_url, width, height, exc) {
	const file_id = 'vulcan-raster';
	await api.addFiles([{
		id: file_id,
		dataURL: data_url,
		mimeType: 'image/png',
		created: Date.now(),
	}]);

	//let Excalidraw build the element: a hand-written object misses fields it needs to
	//paint (crop, scale), and it then sits in the scene as an invisible ghost
	const built = exc.convertToExcalidrawElements([{
		type: 'image',
		fileId: file_id,
		x: 0,
		y: 0,
		width: width,
		height: height,
		customData: { vulcanRaster: true },
	}]);
	const element = built[0];
	element.id = 'vulcan-raster-element';
	element.status = 'saved';

	const elements = api.getSceneElements().filter((item) => item.customData == null || item.customData.vulcanRaster != true);
	elements.push(element);
	api.updateScene({ elements: elements });
	return elements;
}

export function unmount_board() {
	if (state != null && state.root != null) {
		state.root.unmount();
		state = null;
	}
}
