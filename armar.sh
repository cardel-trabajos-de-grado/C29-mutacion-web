#!/usr/bin/env bash
# Copia Python para el navegador (Pyodide) junto a la página.
set -euo pipefail
cd "$(dirname "$0")"
npm ci --silent
mkdir -p sitio/pyodide
cp node_modules/pyodide/{pyodide.mjs,pyodide.asm.mjs,pyodide.asm.wasm,python_stdlib.zip,pyodide-lock.json} sitio/pyodide/
