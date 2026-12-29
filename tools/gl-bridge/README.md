# gl-bridge: image engine layer for the Vulcan apps

Goal: one library that runs image operations on CPU (WebAssembly, SIMD) and GPU (WebGPU/WebGL where an
op maps to a shader), in the browser and on the desktop, with GEGL as one of the backends.

## What is verified so far

| piece | source | state |
| --- | --- | --- |
| babl (color conversion) | discere-os/babl.wasm, prebuilt `build-dual-main/babl-main.{js,wasm}` | **runs in Chrome**: `babl_simd_available()` = 1, RGBA u8 -> RGB u8 correct on a 4 pixel probe (tools/gl-bridge/test-babl.mjs) |
| glib | discere-os/glib.wasm | source + build scripts only, no artifacts, no npm/JSR release |
| gegl | discere-os/gegl.wasm (0.4.63) and durableprogramming/gegl.wasm (same version) | source + JS worker API, no artifacts |
| @discere-os/* on npm or JSR | - | **not published**: registry 404 for babl.wasm/gegl.wasm/glib.wasm, JSR 404, wasm.discere.cloud does not resolve |
| @girs/gegl-0.3 | npm 5.6.0, MIT | TypeScript types for GJS bindings; needs native GEGL + GJS, not a browser runtime |

So the only piece of the GEGL stack that runs today without a build is babl. GEGL itself has to be built
(their build-dual.sh, emsdk + meson + ninja, with glib and babl as side modules) or the ops have to be
implemented in this library.

## Coverage matrix (measured, 320x200 RGBA, Chrome, headless)

| op | backend | time | check | state |
| --- | --- | --- | --- | --- |
| `blur` (radius 6, 3 passes box) | wasm CPU, `-msimd128` build | 9.8 ms | neighbour contrast 3.57 -> 2.69, edges visibly soft | **works** |
| `adjust` (brightness/contrast/saturation) | wasm CPU | 1.2 ms | neighbour contrast 3.57 -> 4.37, mean 90.9 -> 90.3 | **works** |
| `babl` colour conversion (RGBA u8 -> RGB u8) | discere-os prebuilt wasm | - | exact pixel bytes, `babl_simd_available()` = 1 | **works** |
| GEGL graph (any op) | - | - | - | **not built yet**: no published wasm, needs glib + gegl build |
| GPU (WebGPU) path | - | - | - | **not built yet** |

Reproduce: `node tools/vulcan/test-glbridge.mjs` (needs the app served on 127.0.0.1:8899 and
`src/js/libs/glbridge/ops.js` copied to the served root as `ops-test.js`).

## Layout (planned)

- `cpu/` wasm kernels and the SIMD dispatch, including babl for color conversion.
- `gpu/` WebGPU compute shaders for the ops that map cleanly (blur, color, compositing), with automatic
  fallback to the CPU path when WebGPU is missing or the op has no shader.
- `ops/` the op registry: id, label, parameters (the descriptor bridge the UI renders), CPU impl, GPU impl.
- `gegl/` adapter that exposes GEGL ops through the same registry when a GEGL wasm build is present.
- `verify/` the coverage matrix: which ops run, on which backend, with the measured result.
