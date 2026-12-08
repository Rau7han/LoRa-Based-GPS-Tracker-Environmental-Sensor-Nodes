#!/usr/bin/env bash
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cli="${ARDUINO_CLI:-arduino-cli}"
mkdir -p "$here/build/tools"
if ! command -v python >/dev/null; then
 ln -sf "$(command -v python3)" "$here/build/tools/python"
 export PATH="$here/build/tools:$PATH"
fi
for node in 1 2; do
 "$cli" compile --fqbn Seeeduino:nrf52:xiaonRF52840SensePlus \
 --build-property "compiler.cpp.extra_flags=-DPAIR_NODE=$node" \
 --build-path "$here/build/node$node" "$here"
done
