#!/usr/bin/env bash
set -euo pipefail
cli="${ARDUINO_CLI:-arduino-cli}"
index=https://files.seeedstudio.com/arduino/package_seeeduino_boards_index.json
"$cli" core update-index --additional-urls "$index"
"$cli" core install Seeeduino:nrf52@1.1.13 --additional-urls "$index"
"$cli" lib install 'Adafruit BME280 Library@2.3.0' 'Adafruit BusIO@1.17.4' 'Adafruit Unified Sensor@1.1.15' 'TinyGPSPlus@1.0.3' 'ArduinoJson@7.4.3'
