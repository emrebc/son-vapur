#!/bin/bash
# Run npm ci --prefix tools/sky and then npm run bake --prefix tools/sky.
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm "$tmp/clouds"; rmdir "$tmp"' EXIT
"${CXX:-c++}" -std=c++17 -O3 -ffast-math bake.cpp -o "$tmp/clouds"
mkdir -p ../../public/sky
for i in 0 1 2;do
  "$tmp/clouds" "$i" 3072 1024 | node encode.mjs "$i"
done
