#!/usr/bin/env bash
# Builds ExplainerSite: bundles src/ + three.js into dist/makruk_bundle_<timestamp>.js and points index.html at it.
# The AI worker is bundled first and embedded as text, so the page also works from file:// (no module or worker files to fetch).
# Needs node_modules (three, esbuild) at $NODE_DEPS (default: this folder; run `npm install`). three is MIT-licensed (see LICENSE_three.txt).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
NODE_DEPS="${NODE_DEPS:-$HERE}"  # run `npm install` in this folder first (three + esbuild)
TS="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$HERE/build" "$HERE/dist/old"
export NODE_PATH="$NODE_DEPS/node_modules"
ESB="$NODE_DEPS/node_modules/.bin/esbuild"
"$ESB" "$HERE/src/makruk_worker_20261207_160500.js" --bundle --format=iife --minify --outfile="$HERE/build/makruk_worker_bundle.txt" --log-level=warning
"$ESB" "$HERE/src/makruk_main_20261207_160500.js" --bundle --format=iife --minify --target=es2020 --loader:.txt=text \
  --outfile="$HERE/dist/makruk_bundle_$TS.js" --log-level=warning
# move older bundles aside, never overwrite
for f in "$HERE"/dist/makruk_bundle_*.js; do [ "$f" = "$HERE/dist/makruk_bundle_$TS.js" ] || mv "$f" "$HERE/dist/old/"; done
sed -i -E "s#dist/makruk_bundle_[A-Za-z0-9_]+\.js#dist/makruk_bundle_$TS.js#" "$HERE/index.html"
cp "$NODE_DEPS/node_modules/three/LICENSE" "$HERE/LICENSE_three.txt"
echo "built dist/makruk_bundle_$TS.js ($(du -k "$HERE/dist/makruk_bundle_$TS.js" | cut -f1) KB), three $(node -p "require('$NODE_DEPS/node_modules/three/package.json').version")"
