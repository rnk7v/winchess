#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
command -v stockfish >/dev/null || { echo 'Install Stockfish first.'; exit 1; }
npm ci --ignore-scripts --no-audit --no-fund
mkdir -p public/models public/ort
cp node_modules/@scoriiu/fenshot/model/chess-tiles-v2.onnx public/models/
cp node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.{mjs,wasm} public/ort/
npm test
npm run build
printf '\nReady. Run npm start and visit http://127.0.0.1:4180\n'
