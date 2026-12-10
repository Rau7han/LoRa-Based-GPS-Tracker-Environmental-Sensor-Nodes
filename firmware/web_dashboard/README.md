# Local tracker bench dashboard

ESP32S3 + Wio-SX1262 runs a local HTTP server and receives telemetry from two nRF52840 Sense Plus trackers. Tracker firmware is in `../tracker_dashboard/`. This is a bench application, not a production tracker or a LoRaWAN gateway.

Dependencies: Arduino ESP32 core 3.2.0, RadioLib 8.0.0, ArduinoJson 7.4.3. The trackers use Seeed nRF52 core 1.1.13 plus the dependencies of `../bench_test/`.

Copy `secrets.example.h` to `secrets.h` and set the local Wi-Fi credentials. `secrets.h` and build folders are ignored by Git. Compiled ESP32 binaries contain Wi-Fi credentials: do not publish them.

Build ESP32 using `arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3 --build-path "$PWD/build" .`. Build tracker IDs 1 and 2 using the adjacent build script, with `adafruit-nrfutil` and Python on PATH. Verify USB device identity before upload.

The ESP32 prints its DHCP address at 115200 baud. Open that address from the same local Wi-Fi. The page polls every two seconds; each telemetry group is normally refreshed every 20–24 seconds. Readings older than 45 seconds are marked stale. No fake sensor data is supplied.

Telemetry includes BME280 temperature/RH/pressure, 6-axis IMU readings, GPS NMEA/baud/satellite/fix status and fresh coordinates when available, battery voltage estimate, microphone sample count/RMS/peak, motor-driver state and flash initialization status. Mic values are raw PCM level statistics, not calibrated SPL and not live audio. Battery values can be misleading on USB without a battery. GPS fix requires appropriate antenna placement and satellite visibility.

The vibration button sends a directed 5-second command. The tracker times stopping locally and deduplicates repeated command IDs; both ends enforce a cooldown. The UI distinguishes sent, started, stopped, busy, driver_error and timeout states. These are software/driver acknowledgements, not proof of physical motor movement. The webpage uses a per-boot request token to prevent blind cross-site motor commands. There is no user login, TLS or RF encryption; use only on the trusted local bench network, with no port forwarding.

LoRa settings: 866 MHz, SF7, BW125 kHz, CR4/5, preamble12, private sync0x12, normal IQ, +22 dBm requested. India is the assumed location. Trackers have addresses 1/2 and gateway address 3. Every transmitter must have an appropriate LoRa antenna connected, including the Wio for vibration commands. The ESP32's Wi-Fi antenna is separate from its LoRa antenna.

The observed REYAX v0.4.8 proprietary frame layout is destination LE16, source LE16, length U8, then payload; this is a bench-verified format for these modules, not a general REYAX interoperability specification.

## Direct Wi-Fi mode and verified status (2026-12-02)

The ESP32 runs an access point named `LoRa-Tracker-Test`; open http://192.168.4.1 after joining it. Its AP password and router credentials are stored only in ignored `secrets.h`. Router station mode remains enabled, but its observed signal was weak (about −82 to −84 dBm); direct access was requested and confirmed working by the user.

Both trackers have sent BME280, valid IMU readings, GPS NMEA status and nonzero microphone statistics into the Wio receiver. Both IMUs returned WHO_AM_I 0x6A after enabling the manufacturer-required high-drive power pin. GPS had zero satellites/no fix during verification. Flash initialization was not recognized and remains unverified. Battery voltage is an uncalibrated estimate, especially on USB. The user confirmed both working after being asked to test vibration; software motor timing was not independently instrumented.

The tracker uses a bounded internal IMU I2C implementation, drains the full PDM buffer in each callback, and includes a project-local copy of the Seeed core PDM driver with initial DMA buffer setup restored for the installed HAL API. Original source copyright/license headers are preserved. The shared Arduino core was not modified. Wio reception also polls RX-done flags so Wi-Fi operation does not depend solely on GPIO interrupts.

Manufacturer power-pin implementation reference: https://github.com/Seeed-Studio/Seeed_Arduino_LSM6DS3/blob/master/LSM6DS3.cpp

This code is saved locally; this dashboard update has not been committed or pushed to GitHub.

## FIELDLINK USB snapshot transport (2026-12-03)

The serial command `state` (newline terminated, 115200 baud) emits `STATE ` followed by the same JSON as `/api/state`. It is read-only and includes true gateway RSSI/SNR and page ages. This supports the local FIELDLINK dashboard when Wi-Fi is unreliable; radio parameters and the existing Wi-Fi/vibration interface are unchanged. The laptop adapter is `../../software/local_dashboard/bridge/usb_gateway.py`. Stop its user service before uploading or opening another serial monitor. Both tracker images and this gateway image were uploaded in this session; live telemetry from both trackers was verified through the USB adapter. GPS fix and flash initialization remain unresolved.

### Receiver recovery

A failed receive-start used to leave `radioReady=false` indefinitely. The gateway now records `radioError` and `radioRecoveries` in snapshots and retries radio initialization at a two-second interval while not ready. Frequency, RF power and packet format remain unchanged. The local serial diagnostic `rxrestart` requests the same recovery path without transmitting. Repeated failures still require checking the physical radio/power connection; automatic recovery does not establish the cause of the original transient error.

## Two-hop relay update (2026-12-07)

See `../mesh/README.md` for the mesh envelope, same-image tracker configuration, direct/relayed route display and live bench validation. The mesh gateway expects the mesh tracker firmware on both nodes. Snapshot pages retain their existing sensor JSON plus `_mesh` metadata. Gateway sends addressed commands through broadcast and one optional peer relay. Motor timing remains unchanged.
