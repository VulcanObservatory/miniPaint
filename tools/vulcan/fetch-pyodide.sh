#!/bin/sh
# Mirror the Pyodide runtime into a build directory so the app does not depend on a CDN at runtime.
#
#   sh tools/vulcan/fetch-pyodide.sh dist/pyodide
#
# Roughly 20 MB: the core runtime, the Python standard library, and the two wheels the Python tool
# loads (numpy, pillow). The app looks for ./pyodide/ first and falls back to jsdelivr.
set -e
PYODIDE_VERSION="v314.0.8"
CDN="https://cdn.jsdelivr.net/pyodide/${PYODIDE_VERSION}/full"
TARGET="${1:-dist/pyodide}"

mkdir -p "$TARGET"
echo "mirroring pyodide ${PYODIDE_VERSION} into ${TARGET}"

for file in pyodide.js pyodide.mjs pyodide.asm.mjs pyodide.asm.wasm python_stdlib.zip pyodide-lock.json; do
	echo "  ${file}"
	curl -fsSL "${CDN}/${file}" -o "${TARGET}/${file}"
done

# Wheel names carry the python and emscripten ABI, so read them from the lock file instead of guessing.
# Wheels sit at the root of the distribution, next to pyodide.js.
for pkg in numpy pillow; do
	wheel=$(curl -fsSL "${CDN}/pyodide-lock.json" | python3 -c "import json,sys; print(json.load(sys.stdin)['packages']['${pkg}']['file_name'])")
	echo "  ${wheel}"
	curl -fsSL "${CDN}/${wheel}" -o "${TARGET}/${wheel}"
done

du -sh "$TARGET"
