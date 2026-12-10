# FIELDLINK — local LoRa tracking and sensor observatory

A desktop dashboard built on **Traccar 6.18.0 and Traccar Web 6.18.0**, with a local gateway bridge and offline maps. Tracking, geofencing, replay and reports use Traccar. Environmental, IMU, radio and microphone history is stored in a separate local SQLite journal so readings survive periods without GPS.

## Open and run

Open **http://localhost:8082** on this laptop. The initial administrator credentials are in `runtime/admin.json` (owner-readable, excluded from Git). Change your password in account settings if desired; the initial file is not updated automatically.

```bash
cd /home/raushan/projects/LoRa_Tracker/software/local_dashboard
python3 scripts/manage.py start
python3 scripts/manage.py status
python3 scripts/manage.py stop
```

Start installs two **user** systemd services, without sudo. They restart on failure and continue after the terminal closes. They are not enabled at login automatically. To enable that explicitly: `systemctl --user enable fieldlink-traccar fieldlink-dashboard`.

Ports: dashboard/proxy **8082**, internal Traccar **8083**, OsmAnd **5055**. All bind to localhost; no firewall opening or remote access is required. Java 21+ and Node.js 24+ are required. Docker was not usable by this account, so this installation uses the official native Java release.

## Use

1. Power the trackers and connect the ESP32S3/Wio gateway by USB, with separate appropriate LoRa antennas attached. This installation currently uses the reliable USB gateway adapter at `http://127.0.0.1:8765`. LoRa remains the wireless link from each tracker to the gateway.
2. To use Wi-Fi instead of USB, click the gateway status button, choose **Wi-Fi**, then **Test connection** and **Use Wi-Fi**. Choose **USB cable → Use USB** to switch back; your Wi-Fi address is remembered. Testing does not switch the active connection. Keep the gateway powered by a battery or USB power adapter after unplugging its laptop cable. Connect the laptop to the gateway's `LoRa-Tracker-Test` Wi-Fi and set the dashboard's gateway connection to `http://192.168.4.1`. Alternatively, connect both to the same home Wi-Fi and enter the gateway's actual LAN address. The address can change with DHCP.
3. Select a node to inspect sensors. The live map fills the available workspace; Nodes and Details toggle the side panels, Expand map hides both, and History opens full sensor charts. No GPS fix is needed for sensor monitoring. For a GPS fix, place the GPS antenna with a clear sky view.
4. Use the map selector to choose an installed offline region. Bengaluru is installed locally. See [offline maps](docs/maps.md) for any other city/country.
5. Use the left navigation for sensor history, Traccar route replay, geofences, reports and device settings. Dark/light mode is in the left rail. Sensor history exports JSON; Traccar supplies its own report exports.

## Data and firmware

The existing gateway HTTP `/api/state` and compact LoRa packets are reused; the trackers retain their tested sensor firmware, rebuilt/flashed with IDs 1 and 2 at the user’s request. The gateway adds a read-only serial `state` command exposing the same JSON snapshot. All three boards were uploaded and checked after reboot. Polling is every 2 seconds, with deduplication by node/boot/sequence/page. The existing firmware sends one of four pages roughly every 5–6 seconds. This interface is a gateway snapshot, not a durable radio message queue: packets overwritten while the laptop is disconnected cannot be recovered. The local journal/retry queue is durable once packets reach the laptop. `bridge/usb_gateway.py` exposes read-only USB snapshots on localhost:8765 using pyserial 3.5. Enable it with `usbGatewayEnabled` and the stable `usbPort` path in private `config/local.json`; `manage.py` then manages a third user service. Stop `fieldlink-usb-gateway` before flashing or using the gateway serial console, and start it afterward.

| Physical radio address | Traccar unique ID | Current support |
|---|---|---|
| 1 | NODE_001 | Existing tracker 1 |
| 2 | NODE_002 | Existing tracker 2 |
| 3 | — | Reserved gateway address |
| 4 | NODE_003 | Placeholder only; current gateway firmware accepts only nodes 1 and 2 |

The bridge mapping is configurable in `config/local.json`; see `config/example.json`. To add more physical nodes, expand the gateway's fixed two-node receiver/cache and add a mapping and matching Traccar device. Merely creating a device record does not add radio support. No third-node hardware test was performed.

Units: temperature °C, humidity %, pressure hPa, acceleration g, gyro degrees/s, voltage V, RSSI dBm, SNR dB. Speed is converted from firmware km/h to Traccar knots and back for display. Microphone RMS/peak are raw PCM, **not calibrated dB SPL**. Motion is a labeled acceleration/gyro estimate. Battery percentage, HDOP and heading stay unavailable unless firmware actually supplies them; voltage can be affected by USB charging.

Only valid GPS coordinates are forwarded to Traccar, with sensor attributes from the preceding 45 seconds. Every available page is retained in SQLite. This avoids Traccar's initial no-fix fallback to (0,0), which can produce a false first-trip distance. Timestamps represent laptop reception reconstructed from gateway page age, not a GPS-derived timestamp. Sequence gaps are observations at the laptop, not a guaranteed RF loss rate. Traccar delivery is at least once; an ambiguous HTTP failure can produce a duplicate position on retry.

## Storage and backups

- `runtime/traccar/data/`: embedded H2 tracking database.
- `runtime/telemetry.sqlite`: sensor history and forwarding queue.
- `runtime/maps/`: offline regional maps, fonts and sprites.
- `runtime/admin.json`, `config/local.json`: private local credentials/settings.

Run `python3 scripts/manage.py backup` for a consistent private backup. It briefly stops the two services and restarts those that were running. Backups include credentials and should stay private. To restore, stop services first, preserve the current runtime, then restore the archive's paths under this directory. Map packages can be copied separately.

The main dashboard uses radio telemetry age for node online/offline status. Traccar’s own protocol status/reports update only when valid GPS positions arrive. H2 is used for this small local test installation. For a permanent high-volume deployment, follow [Traccar's PostgreSQL guide](https://www.traccar.org/postgresql/), back up first and migrate intentionally. History currently has no automatic deletion; monitor disk usage.

## Source structure and rebuilding

- `bridge/`: HTTP gateway ingestion, SQLite journal, retry, authentication proxy, SSE and offline map serving.
- `config/`: safe default configuration and Traccar settings.
- `frontend/`: local working fork of Traccar Web; generated/ignored in the parent repository.
- `src/traccar-web.patch`: complete custom frontend changes against the pinned upstream revision, including new source files.
- `scripts/`: setup, services, backups and offline map import/download.
- `tests/`, `reports/`: verification code/results, with synthetic tests clearly distinguished from hardware.
- `runtime/`: downloaded dependencies, databases, secrets and maps; never commit this directory.

On a compatible Linux laptop with Java 21+, Node 24+, Git and a user systemd session, run `python3 scripts/setup.py`. It downloads the official backend, clones the pinned frontend, applies the patch, builds and starts locally. Existing frontend source is preserved. Network is needed for installation and map downloads, not for normal local use. Install map assets separately as described in [docs/maps.md](docs/maps.md).

For development: `cd frontend && npm start` (localhost:3000, proxied to the local service). Production: `npm run build`, then refresh localhost:8082. Upstream frontend commit: `b168d6e40a5336f28dccfaa360d07309f4b8f85f` (v6.18.0). Preserve Traccar's license/notices. No GitHub publication was performed in this task.

## Verification and current limits

`npm test` runs journal, normalization, retries and map-range tests. `python3 tests/integration.py` checks the live backend with a temporary synthetic device that is deleted afterward, including first-fix distance, sensors, history, login, device isolation, SSE and WebSocket upgrade. Reports are in `reports/`.

The user confirmed the custom dashboard is visible. Automated browser inspection was unavailable in this session. After uploads, **both physical trackers delivered all four telemetry page types through LoRa → Wio → USB → local journal/dashboard API**. Environmental and IMU validity, microphone and driver status were positive. Home Wi-Fi remains intermittent, so the configured USB transport is used. During that indoor test both GPS modules sent NMEA with zero satellites. A later outdoor run recorded 88 Node 1 positions for replay. See the [field results](../../README.md#verification-and-release-limits). Flash initialization reports false. Battery voltage is not calibrated, and physical motor movement was not tested in this session. See the final verification report for current observations. Synthetic integration tests do not prove RF or GPS operation.

References: [Traccar API](https://www.traccar.org/traccar-api/), [OsmAnd ingestion](https://www.traccar.org/osmand/), [Traccar Web](https://github.com/traccar/traccar-web), [Protomaps](https://docs.protomaps.com/).
