# XIAO ESP32S3 + Wio-SX1262 receiver

Receive-only diagnostic firmware for the **B2B-connected ESP32S3 kit**, using Arduino ESP32 core 3.2.0 and RadioLib 8.0.0. No Wi-Fi, LoRa transmissions, or sensor simulations are included.

## Hardware configuration

GPIO: SPI SCK 7, MISO 8, MOSI 9; NSS 41, DIO1 39, RESET 42, BUSY 40; RX enable 38. SX1262 DIO2 controls the RF switch; DIO3 powers the TCXO at 1.8 V.

Evidence:
- [Seeed kit documentation](https://wiki.seeedstudio.com/wio_sx1262_with_xiao_esp32s3_kit/)
- [Seeed B2B interface](https://wiki.seeedstudio.com/xiao_esp32s3_%26_wio_SX1262_kit_for_meshtastic/)
- [Meshtastic upstream pin configuration for this kit](https://github.com/meshtastic/firmware/blob/master/variants/esp32s3/seeed_xiao_s3/variant.h)
- [RadioLib source/API](https://github.com/jgromes/RadioLib)

## Build and upload

```sh
arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3 --build-path "$PWD/build" .
arduino-cli upload --fqbn esp32:esp32:XIAO_ESP32S3 --port /dev/ttyACM2 --input-dir "$PWD/build" .
```

Verify the serial port belongs to the ESP32S3 before upload; ACM numbers can change. If automatic bootloader entry fails, hold BOOT, press/release RESET, release BOOT, and upload using its newly enumerated port.

USB serial runs at 115200 baud. `info` prints radio status. Successful packets print exact hex bytes, printable ASCII, RSSI and SNR. Packets that fail the radio checksum are explicitly reported as RX_ERROR and do not count as valid data.

Initial settings: 866 MHz, SF7, BW125 kHz, CR4/5, preamble12, explicit header, private sync word 0x12, normal IQ. Commands `sync HEX` and `iq 0` / `iq 1` allow receiver-only compatibility diagnostics. The REYAX protocol is proprietary: the initial sync word is a test candidate, not a documented interoperability guarantee. A successful radio initialization alone does not prove REYAX reception. Raw bytes must be matched to a deliberately sent payload before claiming success.

This replaces the ESP32S3's previous application when successfully uploaded. It does not turn the board into a LoRaWAN gateway or claim compatibility with Meshtastic packets.

## Live verification and test runner

See `../reports/wio-receiver-2026-12-01/status.md` for the current physical-test result and limitations. Firmware additionally decodes the observed REYAX frame layout when its length agrees exactly; the raw bytes remain available.

Run `python3 test_receiver.py --run-866mhz-test --source 2 --output ../reports/NEW-DIRECTORY` with both tracker test firmwares running. The output directory must be new. The optional `--power-dbm 6` temporarily changes transmitter power after verification and attempts to restore 0 dBm at completion; inspect restoration readbacks if a device loses communication. The selected transmitter must have its LoRa antenna attached; `--source 1`, `--source 2`, or `--source both` explicitly controls which trackers transmit. Selecting both requires antennas on both trackers. A LoRa antenna on the Wio is needed for meaningful reception/range testing and the 866 MHz band appropriate for the actual location. This sends diagnostic messages, not sensor telemetry.

User clarified that only one antenna was available and moved it to tracker 2. Do not use the earlier two-transmitter tests as properly antenna-equipped range tests. The Wio never transmits with this firmware.
