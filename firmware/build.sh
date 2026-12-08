#!/usr/bin/env bash
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cli="${ARDUINO_CLI:-arduino-cli}"
mkdir -p "$here/build/tools"
if ! command -v python >/dev/null; then
  ln -sf "$(command -v python3)" "$here/build/tools/python"
  export PATH="$here/build/tools:$PATH"
fi
"$cli" compile --fqbn Seeeduino:nrf52:xiaonRF52840SensePlus \
  --build-property 'compiler.c.extra_flags=-DCONFIG_NFCT_PINS_AS_GPIOS -DCONFIG_GPIO_AS_PINRESET' \
  --build-property 'compiler.cpp.extra_flags=-DCONFIG_NFCT_PINS_AS_GPIOS -DCONFIG_GPIO_AS_PINRESET' \
  --build-path "$here/build" "$here/bench_test"
