# RYLR993_Lite two-board bench test

Dedicated firmware for Seeed XIAO nRF52840 **Sense Plus**, using Seeed nRF52 core 1.1.13. This replaces the running all-peripheral bench sketch; that source remains in `../bench_test/`.

- Node 1, primary TX: USB serial `68080C95F79C2040`.
- Node 2, primary RX: USB serial `C7ACE6BCC95A303B`.
- LoRa UART: 9600 baud; XIAO D6 TX to module RX, D7 RX from module TX. D0 drives module reset low momentarily.
- Both nodes can transmit so the test verifies both directions.
- No automatic RF transmission at startup. Host `arm` enables the explicit `send PAYLOAD` command; `disarm` or MCU reset disables it. Raw `at AT...` commands are intended for deliberate diagnostics.

## Build and upload

Install Arduino CLI, Seeed nRF52 core 1.1.13, and `adafruit-nrfutil==0.5.3.post16` on PATH (Python environment). Run `./build_pair.sh`. It builds separate node 1 and node 2 images under ignored `build/` directories. Upload each matching directory with Arduino CLI, the exact FQBN `Seeeduino:nrf52:xiaonRF52840SensePlus`, and its verified current `/dev/ttyACM*` port. Do not assume ACM numbering stays fixed.

## Brief physical test

Both supplied antennas must be attached. The recorded test assumes operation in India and uses 866 MHz at 0 dBm. Confirm the permitted band for your actual location before rerunning. This is a short bench connectivity test, not range or regulatory certification.

Install Python `pyserial`, then run from this directory:

```sh
python3 test_pair.py --run-866mhz-test --output ../reports/radio-pair-NEW-RUN
```

Use a new output directory to preserve earlier evidence. The script verifies node identities, selects REYAX proprietary point-to-point mode, resets the modules if changing modes, reads existing settings, and configures/readbacks:

- 866000000 Hz, 0 dBm
- SF7, 125 kHz bandwidth, coding rate 4/5, preamble 12
- Addresses 1 and 2, transceiver mode
- Fixed network ID 18 inherent to RYLR993 proprietary mode

It sends five distinct packets in each direction with three seconds between requests. A pass requires exact received sender, length and payload for all ten packets; transmitter acknowledgements alone do not count. RSSI and SNR are recorded. Both nodes are disarmed at completion. Radio mode/settings may persist in module flash; this is not a LoRaWAN configuration. No factory reset or credential reads are performed.

## Manufacturer references

- [RYLR993_Lite product and downloads](https://reyax.com/product/LoRa/RYLR993_Lite)
- [Official AT command manual](https://reyax.com/upload/products_download/download_file/RYLR993_AT_Command.pdf): firmware V0.4.8; proprietary mode sections 5.0–5.3.

Test evidence is in `../reports/radio-pair-2026-12-01/`. This test does not validate GPS, sensors, motor, battery charging, antenna matching or maximum range.

## Timed battery test

After verifying radio settings and antennas, `arm` then `batterytest` schedules 12 numbered packets to the peer, starting after 15 seconds and spaced 5 seconds apart. Disconnect only the sending board USB while retaining battery power. Capture `+RCV` at the USB-connected peer and record whether sender USB is absent at reception. The sender disarms after the last packet; `disarm` cancels the schedule. MCU reset cancels the test. This verifies battery-powered radio operation, not battery charging safety or runtime. Replacement Tracker 1 USB serial is `0D4B14EFDC0FBDF7`; use `test_pair.py --node1-usb-serial` to select it.
