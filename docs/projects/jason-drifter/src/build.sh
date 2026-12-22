#!/usr/bin/env bash
# Build only the known Drifter archive. Keep generated files in a fresh isolated directory.
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -f upload/drifter_dir.vpk ]]; then
  echo 'Place the original drifter_dir.vpk in src/upload/ before building.' >&2
  exit 1
fi
export OPENBLAS_NUM_THREADS=1
unset PYTHONOPTIMIZE
mkdir -p build
run=$(mktemp -d "$PWD/build/test-XXXXXXXX")
cp -- *.py *.cpp meshoptimizer.h "$run/"
ln -s "$PWD/upload" "$run/upload"
cd "$run"
echo "Building in $run"
mkdir -p kit
g++ -O2 -fPIC -shared vertexcodec.cpp indexcodec.cpp simplifier.cpp -o opt.so
g++ -O3 -fPIC -shared render.cpp -o render.so
python3 inventory.py
python3 clips.py
python3 quick_override.py
python3 posture.py
python3 skin.py
python3 coat_fit.py
python3 make.py
python3 readback.py
python3 portraits.py
python3 verify.py
python3 gltf.py --compare
if command -v blender >/dev/null; then
  blender -b --python-exit-code 1 -P blender_stage.py -- kit/Jason-Drifter.glb kit/Jason-Drifter.blend
fi
echo "Validated build in $run"
