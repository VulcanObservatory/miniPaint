# Resynthesizer engine as WebAssembly

Upstream: https://github.com/bootchk/resynthesizer (GPLv3, Copyright (C) 2010, 2011 Lloyd Konneker).

Build (emscripten 7.0.5):

1. Clone upstream to /tmp/resynth2.
2. Apply the three patched headers in this folder over lib/: buildSwitches.h (SYNTH_THREADED and SYNTH_USE_GLIB_THREADS off), progress.h (single GMutex member), glibProxy.h (include guard, stddef.h, GMutex typedef, g_rand_int_range / g_rand_new_with_seed defines, no trailing semicolon in g_mutex_init).
3. `emcc -O2 -I. -Ilib -include lib/glibProxy.h -c lib/{engine,imageSynth,imageFormat,engineParams,progress,glibProxy}.c`
4. Link with tools/synth-wasm/synth_wasm.c to src/js/libs/synth/synth.js:

```
emcc -O3 synth_wasm.o engine.o imageSynth.o imageFormat.o engineParams.o progress.o glibProxy.o \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web -sSINGLE_FILE=1 -sALLOW_MEMORY_GROWTH=1 \
  -sEXPORTED_FUNCTIONS='["_malloc","_free","_vulcan_synth","_vulcan_synth_cancel"]' \
  -sEXPORTED_RUNTIME_METHODS='["HEAPU8"]' -o src/js/libs/synth/synth.js
```

Bridge: `vulcan_synth(rgbaPtr, maskPtr, width, height, patchSize, maxProbeCount, matchContextType, fillAlpha)` returns 0 on success. Mask 255 marks the pixels to synthesize. Measured: 96x96 with a 24x24 hole, patch 9, 200 probes, 26 ms.
