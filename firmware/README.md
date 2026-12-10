# Tracker bench-test firmware

Interactive diagnostic firmware for this project's **XIAO nRF52840 Sense Plus**. No wiring or PCB changes are needed. It is a bench tool, not finished tracking firmware. Compilation and host tests are verified; **no physical board has been flashed or tested by this change**.

## Build

Use Arduino CLI and Python 3 on Linux/macOS (scripts use Bash). The exact board target is `Seeeduino:nrf52:xiaonRF52840SensePlus` from **Seeed nRF52 Boards 1.1.13**, not the mbed core or the older Sense variant.

```bash
cd firmware  # from the repository root
./setup.sh
# Seeed's packaging step requires this utility on PATH:
python3 -m venv .venv
.venv/bin/pip install adafruit-nrfutil==0.5.3.post16
export PATH="$PWD/.venv/bin:$PATH"
./tests/run.sh
./build.sh
```

`ARDUINO_CLI=/path/to/arduino-cli` overrides the CLI executable. `setup.sh` installs the pinned board package and BME280 2.3.0, BusIO 1.17.4, Unified Sensor 1.1.15, TinyGPSPlus 1.0.3 and ArduinoJson 7.4.3. BLE, PDM, SPIFlash and USB are bundled with the pinned board core. Build products remain in ignored `build/`. Do not commit `.venv/`.

**Use `build.sh`:** it passes `CONFIG_NFCT_PINS_AS_GPIOS` and `CONFIG_GPIO_AS_PINRESET` to the core. At first boot Nordic startup code persistently configures the NFC-shared pins as GPIO and P0.18 as reset, then may reboot. This disables NFC antenna functionality, which is required because this PCB uses those pins for GPS. `status` prints the actual UICR values; GPS is inhibited if the NFC mux is still enabled. A bare Arduino IDE build without these flags is not equivalent. No firmware erase/recovery procedure is run by these scripts.

## Upload and console

Keep the slide switch in RUN, connect XIAO USB, and identify the port:

```bash
arduino-cli board list
arduino-cli upload --fqbn Seeeduino:nrf52:xiaonRF52840SensePlus \
  --port /dev/ttyACM0 --input-dir build bench_test
arduino-cli monitor --port /dev/ttyACM0 --config baudrate=115200
```

Replace the port with the actual one. Double-tap XIAO reset if the bootloader is needed, then recheck the port. Never flash another connected board by guessing its port. Firmware starts without waiting indefinitely for USB. Send commands with a **newline** (LF or CRLF). Type `help`, then `all`. There is no automatic motor pulse or LoRa transmission at startup. No credentials or LoRaWAN keys are embedded.

## Verified carrier connections

Source: [`All_pinouts.csv`](../docs/bom-and-pinouts/PCB_Routing/All_pinouts.csv) and the recorded manufacturer schematic review.

| Function | XIAO physical signal / MCU pad | Core object |
| --- | --- | --- |
| LoRa reset | D0 / P0.02 | D0, released normally |
| LoRa RX input | D6 / P1.11, MCU TX | Serial1 TX |
| LoRa TX output | D7 / P1.12, MCU RX | Serial1 RX |
| GPS TX output | D14 / P0.09, MCU RX | Serial2 RX / PIN_NFC1 (index 33) |
| GPS RX input | D15 / P0.10, MCU TX | Serial2 TX / PIN_NFC2 (index 34) |
| External I²C | D4 P0.04 SDA; D5 P0.05 SCL | Wire, 100 kHz |
| Onboard IMU | Internal P0.07 SDA / P0.27 SCL | Wire1, separate bus |
| RUN_EN | XIAO reset P0.18, regulator EN, supervisor output | Hardware; never driven as GPIO |

Do **not** use integer `14` or `15` for GPS: those core indices control battery sensing and IMU power. The exact Plus variant defines the correct aliases. GPS starts at 9600 baud; LoRa host starts at 115200. Firmware revisions of RYLR993 also document 9600, so select the matching host baud if there is no response.

## Commands and what they prove

| Command | Action / expected evidence |
| --- | --- |
| `status` | Uptime, reset/NFC mux values, UART counters and GPS status |
| `all` | Read-oriented board sweep, RGB sequence, LoRa AT/version queries and three-second mic capture; excludes motor, BLE advertising and RF TX |
| `i2c` | Scan carrier and internal buses; carrier expects BME280 `0x76`, DRV2605L `0x5A` |
| `bme` | Confirm ID `0x60`, print °C / %RH / hPa, reject invalid/out-of-range samples |
| `drv` | Confirm DRV2605L ID 7 and report thermal/overcurrent flags; does not prove motor motion |
| `motor` | One 300 ms ERM pulse; subsequent console command also stops it |
| `gps` | Bytes/checksums/fix age, satellites, coordinates; no fix is distinct from no UART data |
| `gpsraw on` / `gpsraw off` | Display incoming NMEA; coordinates are private data |
| `gpsbaud 9600` / `gpsbaud 115200` | Change host baud and reset parser/counters; does not reconfigure GPS |
| `lora` | Send `AT` and `AT+VER=?`; inspect `OK` and firmware response |
| `lorabaud 9600` / `lorabaud 115200` | Change host baud only |
| `lorareset` | Pulse RESET_N for 20 ms, release; expect module boot/READY then rerun `lora` |
| `radio AT...` | Explicit AT passthrough, e.g. `radio AT+VER=?`; may change module settings or transmit |
| `imu` | LSM6DS3TR-C WHO_AM_I `0x6A`, 104 Hz ±2 g / ±250 dps samples; rotate and repeat |
| `mic` | Three-second mono 16 kHz PDM capture; prints sample count and min/max; clap to test response |
| `led` | Active-low red/green/blue sequence; visually inspect |
| `ble` | Advertise `LoRa-Tracker-Bench` for 60 s; verify with a phone BLE scanner |
| `flash` | Onboard QSPI JEDEC identification and 16-byte read; no erase/data-write test |
| `battery` | Approximate voltage using Plus R16=1 MΩ/R17=499 kΩ divider and nominal ADC reference; compare DMM |
| `stop` | Stop motor/mic/BLE advertisement/raw GPS output; does not cancel independent LoRa modem operations |

Motor configuration uses **ERM open-loop unsigned RTP**, not an LRA waveform or automatic calibration. TI's 0.02159 × OD_CLAMP formula with 138 gives approximately 2.98 V average full-scale. Driver faults inhibit startup. A 300 ms stop is software-timed, not a hardware cutoff: if I²C fails, use the physical switch to remove peripheral power. Observe current and motion; do not interpret a register write as a passed motor test. The driver EN is hardwired in this design.

BME280 samples require comparison against a known instrument; BLE advertising does not prove throughput/range; flash read does not prove all memory; GPS NMEA does not prove antenna performance. `gps` prints coordinates only when a fresh valid location exists. Sensor values are diagnostics, not calibrated measurements.

## Physical bench sequence

1. Inspect soldering and battery connector polarity (**P1 pin 1 positive, pin 2 GND**) with power disconnected. Check for shorts. Keep the motor test disabled initially. Use current-limited power and measure the peripheral rail before connecting optional I²C devices.
2. Start on USB with the switch in RUN. Measure `+3V3_PERIPH`, ground continuity and supply current. Run `all`, wait for mic completion, and record each observation in [`bench-results.csv`](bench-results.csv). Expected sensor IDs are detailed above; ACK alone is insufficient.
3. Run `led`, `imu`, `mic`, `ble`, and `flash` individually. Confirm visual/motion/audio/phone responses. For the I²C expansion connector, connect a known **3.3 V compatible** device following the saved connector pinout, then compare `i2c` scans. Firmware cannot detect an unpopulated connector's continuity.
4. Fit the actual GPS antenna and test outdoors. Verify checksum-valid NMEA and a fresh fix. Do not invent antenna bias circuitry: the archive still records uncertainty about this active antenna/bias arrangement. GPS TX-to-MCU is exercised automatically; the GPS RX input remains **untested** because no undocumented configuration commands are sent. Check it with a logic analyzer and the receiver's verified command specification if required.
5. Attach the correct LoRa antenna before **any** TX. `lora` only proves the AT UART. For an RF test, use a second compatible module; follow the linked REYAX manual for your reported firmware to select proprietary/LoRaWAN mode, a locally permitted band/power, matching modulation and addressing. Send one short packet using `radio AT...` and verify reception, payload, RSSI/SNR at the other end; reverse direction. No region, network key, join, continuous tone or factory reset is selected automatically. **AT OK is not an RF pass.** Modem test mode stop commands differ; `stop` only stops local diagnostics.
6. Run `motor` once and monitor the rail/current. Observe vibration and then silence. Run `drv` again to check latched faults. Repeat while GPS is receiving and during one explicitly triggered LoRa packet to check droop/reset. Sensor outputs alone cannot certify transient margins.
7. With a protected, correctly polarized battery of appropriate charge rating, test USB-to-battery transfer, USB reinsertion and charging with meters. A 3.7 V nominal LiPo reaches about 4.2 V; battery ADC readings do not validate charger termination, charging current, battery protection or capacity. The sketch keeps Seeed's low-current selection (HICHG input), not high-current charging. Verify the fitted board revision independently.
8. Test OFF/standby: switch pulls RUN_EN/reset low and disables the peripheral regulator; USB charging is intended to remain available. Firmware cannot report while held in reset. Check peripheral voltage/current with a meter, then RUN and verify restart. This is **not** a complete battery disconnect. For undervoltage tests use a controllable supply and the actual supervisor-divider threshold, not deliberate over-discharge of a LiPo.

No test exercises unused pads/NFC (pins are occupied by GPS), antenna impedance, RF certification, cell protection, or charging termination purely in software. Historical PCB review concerns remain open; see `manufacturing/README.md` and the dated routing reports.

## Sources and validation

- [Seeed XIAO documentation](https://wiki.seeedstudio.com/XIAO_BLE/) and the installed 1.1.13 `Seeed_XIAO_nRF52840_Sense_Plus/variant.{h,cpp}`.
- [Seeed Arduino core](https://github.com/Seeed-Studio/Adafruit_nRF52_Arduino): UART2, PDM, Bluefruit, battery mapping and Nordic startup UICR code.
- [TI DRV2605L datasheet](https://www.ti.com/lit/ds/symlink/drv2605l.pdf), sections 8.5/8.6: ID, ERM open-loop, OD_CLAMP and unsigned RTP bit 3 in register 0x1D.
- [ST LSM6DS3TR-C register definitions](https://github.com/STMicroelectronics/lsm6ds3tr-c-pid/blob/master/lsm6ds3tr-c_reg.h) and [datasheet](https://www.st.com/resource/en/datasheet/lsm6ds3tr-c.pdf).
- [RYLR993 AT manual](https://reyax.com/upload/products_download/download_file/RYLR993_AT_Command.pdf), F/W 0.4.8: AT/version commands and mode-dependent radio operations. Confirm against the module's reported firmware.
- Project `datasheets/LCM1027A2445F.notes.md` and `XIAO_Plus_schematic.notes.md` for motor and power evidence.

`tests/run.sh` checks overflow/CRLF handling (oversized input cannot execute a truncated motor/radio command) and 12 archived hardware pin/net assignments. `reports/build-verification.txt` records the actual build result. Physical test results remain blank until measured.
