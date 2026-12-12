# LoRa-Based GPS Tracker & Environmental Sensor Nodes

![FIELDLINK tracker in its open base beside the gateway and laptop on the rooftop](assets/photos/fieldlink-rooftop.jpg)

Two battery-powered sensor nodes, one LoRa gateway, and a local laptop dashboard. Each custom node combines GPS, environmental sensing, motion sensing and a vibration output. Either node can forward the other node's packets to the gateway using a one-relay protocol.

This repository includes the tracker and gateway sketches, the FIELDLINK dashboard, PCB design files and the printable enclosure. The December field tests captured an outdoor GPS route and changes in rooftop temperature. Maximum radio range, battery runtime and geofence crossing alerts still need field measurements.

## What it does

- Receives telemetry from two interchangeable tracker nodes.
- Supports direct reception and forwarding through one peer, with duplicate suppression.
- Displays temperature, humidity, pressure, IMU readings, microphone levels, battery voltage and radio RSSI/SNR where provided.
- Uses Traccar for valid GPS positions, tracking history, geofences and reports.
- Stores sensor history locally even when GPS has no fix.
- Connects the gateway to the laptop over USB serial or local Wi-Fi HTTP.
- Sends addressed vibration commands through the radio network.

This is a small mesh-like relay system, not an arbitrary multi-hop mesh, LoRaWAN or Meshtastic implementation. It currently supports **two tracker nodes**. A third device entry in the example server configuration is a placeholder, not third-node firmware support.

## Hardware

| Device | Parts |
|---|---|
| Tracker, two units | Seeed XIAO nRF52840 Sense Plus; REYAX RYLR993_Lite; ATGM336H-6N-74 GPS; BME280; onboard IMU and microphone |
| Haptics | DRV2605LDGSR and LCM1027A2445F vibration motor |
| Power | Single-cell LiPo, XIAO charging circuit, TPS63031 peripheral regulator |
| Gateway | Seeed XIAO ESP32-S3 with Wio-SX1262, separate LoRa and Wi-Fi antennas |
| Server | Local Linux laptop running FIELDLINK and Traccar |

![Assembled tracker PCB](assets/photos/tracker-pcb.jpg)

The tracker PCB is approximately 70 × 36 × 1.6 mm with two copper layers. The selected battery reference is SPB-053450, labelled 1800 mAh, 50 × 34 × 5 mm. Actual battery runtime has not been established.

Build references: [tracker schematic (PDF)](docs/bom-and-pinouts/Tracking-schematic.pdf) and [assembly BOM (CSV)](docs/bom-and-pinouts/Tracker-assembly-BOM.csv).

## Packet flow

```text
Tracker 1 ────────────────┐
    ↕ one peer relay     ├── Wio-SX1262 gateway ── USB or Wi-Fi ── Laptop
Tracker 2 ────────────────┘                              FIELDLINK + Traccar
```

Both trackers run the same firmware. A stored node ID distinguishes them. Packets retain the original sender's identity, and a boot/session plus message number lets the receiver discard duplicates. A packet can pass through **one relay only**. RSSI and SNR reported by the gateway describe the last radio hop.

See [protocol and relay documentation](firmware/mesh/README.md). Continuous listening is convenient for relay operation but is not a low-power sleep strategy. The current protocol does not provide application-level encryption or authentication.

## Run the dashboard

The current installation targets Linux with Java 21+, Node.js 24+, Python 3 and Git. See [the detailed dashboard guide](software/local_dashboard/README.md) for USB bridge dependencies, local services and map setup.

```bash
git clone https://github.com/Rau7han/LoRa-Based-GPS-Tracker-Environmental-Sensor-Nodes.git
cd LoRa-Based-GPS-Tracker-Environmental-Sensor-Nodes
git lfs install
git lfs pull
cd software/local_dashboard
python3 scripts/setup.py
```

The setup script downloads the pinned Traccar backend and builds the included frontend. Initial administrator credentials are generated locally in `runtime/admin.json`; that directory is deliberately excluded from Git.

For later sessions:

```bash
python3 scripts/manage.py start
python3 scripts/manage.py status
# When finished:
python3 scripts/manage.py stop
```

Open **http://localhost:8082**. Power the gateway and trackers, then choose USB or Wi-Fi in the gateway connection control. Unplugging a USB cable also removes its power unless another supply is connected.

The backend/frontend version is pinned to Traccar **6.18.0**. The exact customized frontend source is included in `software/local_dashboard/frontend/`, along with its upstream license. A patch against the recorded upstream revision is also retained in `src/traccar-web.patch`. The Traccar backend is downloaded from upstream rather than duplicated here.

![FIELDLINK sensor dashboard](assets/screenshots/08-dark-theme-sensor-dashboard.jpg)

Sensor records use local SQLite storage; Traccar tracking uses its local database. No production database, GPS history, private network configuration or account credentials are included. Regional offline map packages are downloaded separately; see [map instructions](software/local_dashboard/docs/maps.md).

## FIELDLINK dashboard gallery

Select a screenshot to see the readings at full size.

| Rooftop temperature, humidity and pressure | Acceleration and gyroscope |
| --- | --- |
| [![Temperature, humidity and pressure during the rooftop test](assets/screenshots/rooftop-environment.jpg)](assets/screenshots/rooftop-environment.jpg) | [![Tracker acceleration and gyroscope history](assets/screenshots/imu-history.jpg)](assets/screenshots/imu-history.jpg) |
| **Battery voltage estimate** | **Microphone RMS and peak levels** |
| [![Estimated tracker battery voltage over time](assets/screenshots/battery-voltage.jpg)](assets/screenshots/battery-voltage.jpg) | [![Microphone RMS and peak levels over time](assets/screenshots/microphone-levels.jpg)](assets/screenshots/microphone-levels.jpg) |

## Firmware

| Directory | Purpose |
|---|---|
| `firmware/tracker_dashboard/` | Operating tracker firmware for both custom PCBs |
| `firmware/web_dashboard/` | ESP32-S3/Wio gateway firmware |
| `firmware/mesh/` | Shared protocol, host tests and live verification tool |
| `firmware/bench_test/` | Original interactive hardware diagnostics |
| `firmware/hardware_diagnostic/`, `radio_pair/`, `wio_receiver/` | Additional diagnostic and radio test tools |

Use the pinned toolchains in the firmware documentation. Tracker target: `Seeeduino:nrf52:xiaonRF52840SensePlus`; gateway target: `esp32:esp32:XIAO_ESP32S3`.

```bash
bash firmware/setup.sh
python3 -m venv firmware/.venv
firmware/.venv/bin/pip install adafruit-nrfutil==0.5.3.post16
export PATH="$PWD/firmware/.venv/bin:$PATH"
cd firmware/tracker_dashboard
bash build.sh
```

Flash the same tracker build to both boards, resolving the actual USB ports first. At 115200 baud, send `node 1` to one tracker and `node 2` to the other. New trackers remain radio-disabled until configured. Use `info` and `mesh` for diagnostics.

For the gateway, copy `firmware/web_dashboard/secrets.example.h` to a local `secrets.h` and supply your own Wi-Fi settings. Never commit that file or distribute a compiled binary containing your credentials. Keep generated protocol headers synchronized with `firmware/mesh/protocol.h`.

The December 8 tracker and gateway sketches request +22 dBm at 866 MHz, SF7 and 125 kHz bandwidth. Earlier bench tests used 0 dBm. Actual radiated power was not measured. Before transmitting, fit matching antennas and select a frequency, power and airtime permitted at the test location.

### Controller pin notes

| Signal | XIAO connection |
|---|---|
| LoRa TX / RX | D6 / P1.11 and D7 / P1.12; cross TX to module RX |
| LoRa reset | D0 / P0.02 |
| External I²C | SDA D4 / P0.04; SCL D5 / P0.05 |
| GPS RX / TX | D14 / P0.09 and D15 / P0.10 |

GPS uses the NFC-capable pins configured as GPIO. The pinned core uses `PIN_NFC1` / `PIN_NFC2` (Arduino indices 33 / 34), not raw Arduino integers 14 / 15. A fresh or replacement XIAO needs the correct persistent NFC/reset configuration. Follow the startup checks in the tracker code.

## Repository map

| Folder | Contents |
|---|---|
| `firmware/` | Operating firmware, diagnostics and protocol tests |
| `software/local_dashboard/` | Local server/bridge, full customized frontend, setup scripts and tests |
| `src/eda/` | Historical native EasyEDA projects and source snapshots |
| `cad/enclosure/current/` | Current open tracker base, editable SolidCraft source, STEP and STL |
| `cad/enclosure/archive/` | Older enclosure revisions, retained as history |
| `cad/models/`, `cad/reference/` | Module and reference geometry |
| `datasheets/` | Manufacturer documentation and reference notes |
| `docs/` | BOM, pinout and hardware archive documentation |
| `manufacturing/` | Fabrication status and limitations |
| `scripts/` | Historical design automation; inspect before use |
| `previews/`, `assets/` | CAD/PCB previews and selected project photos/screenshots |

Large CAD models, PDFs and archives use Git LFS. Selected JPEG photos are stored as ordinary files so they can render directly in the README. Full photo collections and Instructables upload duplicates are kept in the original local project rather than duplicated here.

## Verification and release limits

- **Relay bench test.** Both trackers delivered telemetry and command replies through their peer when the gateway suppressed direct reception. One command path needed a retry.
- **Outdoor GPS, December 8.** With Node 2 on the roof, FIELDLINK replayed 88 stored positions from Node 1. Traccar reported 0.51 km for Node 1 and 0.63 km for stationary Node 2. Drift affects those totals. The route does not establish radio range.
- **Environment, December 9.** Both boards reached about 42.1 °C near 10:50 AM IST and cooled toward 32 °C after the rooftop test. Sunlight can heat the board above ambient air temperature.

Before manufacturing another revision, reconcile the native project with the intended PCB. The collected hardware archives are historical and are **not a newly approved fabrication release**. Review active GPS antenna bias, RF impedance/stackup, regulator layout/current capability and the dated design notes. See [manufacturing status](manufacturing/README.md).

The current tracker enclosure is an open base without a matching lid or weatherproof rating. Archived lids are not automatically compatible. Confirm real component, cable, screw and battery fit before printing a production batch.

A single-cell LiPo reaches about 4.2 V when full. This PCB's battery connector uses pin 1 positive and pin 2 ground; verify cable polarity with a meter. RUN/standby is not a hard battery disconnect. Begin hardware checks with the battery disconnected and stop if a component heats unexpectedly.

## Engineering and troubleshooting notes

- **GPS serial port.** Physical D14 and D15 are P0.09 and P0.10. The pinned Seeed core names them PIN_NFC1 and PIN_NFC2 (Arduino indices 33 and 34). If the receiver sends valid NMEA sentences but sees no satellites outdoors, check sky view and the active antenna's required DC bias at the feed.
- **Power and standby.** D1 and Q1 select the USB or battery supply path. U9 grounds RUN_EN in standby. The TPS3808 supervisor shares that line with the regulator enable and XIAO reset pad. External reset must be enabled for the controller to stay in reset. Disconnect USB and battery before resistance checks.
- **Repeat fabrication.** The GPS feed measures about 2.61 mm on top copper with ground below. Its 0.9 mm width has no confirmed 50 Ω stackup. Check it with the fabricator and review the buck-boost inductor paths before a repeat order. The NextPCB quote parser reported a minimum drill near 0.305 mm. Copper weight, finish and ordered quantity lack a final order record.
- **Relay diagnostics.** The original sender, boot session and sequence distinguish new packets from repeats. A randomized delay and one-relay limit bound forwarding. A command acknowledgement reports software state. Verify physical vibration separately. The controlled relay tests suppressed direct packets in gateway software. Outdoor range and battery runtime still need measured tests.

## Tests

```bash
cd software/local_dashboard
npm --prefix frontend ci
npm test
```

Protocol tests are in `firmware/mesh/tests/`. Software tests do not certify the electrical design or replace physical GPS, antenna, charging and motor checks.

## Credits and licensing

Built using Traccar/Traccar Web, RadioLib, the Seeed/Arduino ecosystems and the component manufacturers' documentation. Preserve the upstream licenses bundled with those sources. Manufacturer datasheets, third-party models and reference geometry remain their respective owners' material. No blanket license is asserted over this mixed archive; select an explicit license for original project contributions before a public release.
