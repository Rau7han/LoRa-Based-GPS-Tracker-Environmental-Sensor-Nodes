#!/usr/bin/env bash
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cli="${ARDUINO_CLI:-arduino-cli}"
cp "$here/../mesh/protocol.h" "$here/mesh_protocol.h"
"$cli" compile --fqbn Seeeduino:nrf52:xiaonRF52840SensePlus --build-path "$here/build/mesh" "$here"
