#!/bin/bash
# Run from the repository root, with the development server listening on PORT.
set -euo pipefail
temp="$(mktemp -d)"
trap 'rm -rf "$temp"' EXIT
export PORT="${PORT:-5188}"
mkdir -p public/indirect
"${CXX:-c++}" -std=c++17 -O3 tools/light/bake.cpp -o "$temp/transport"
node tools/light/export.mjs "$temp/world"
for file in "$temp/world/"*.txt; do
  name="$(basename "$file" .txt)"
  "$temp/transport" "$file" "$temp/$name.bin" 128
done
cp "$temp/"*.bin public/indirect/
node tools/light/reflections.mjs "$temp/atlas"
cp "$temp/atlas/"*.webp public/indirect/
