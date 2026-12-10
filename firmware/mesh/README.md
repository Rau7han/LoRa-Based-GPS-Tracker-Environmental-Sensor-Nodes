# FIELDLINK two-hop LoRa relay

This adds a bounded, best-effort relay to the existing two trackers and SX1262 gateway. Both trackers use the **identical `tracker_dashboard/build/mesh` image**. Only their persistent node ID differs (`node 1` or `node 2` on USB serial at 115200 baud). Identity is saved in the XIAO internal filesystem, not the currently unrecognized external QSPI flash. Either tracker can be rooftop or remote without reflashing. Never give both the same ID.

## Radio and forwarding

The December 8 build uses 866 MHz, SF7, BW125, CR4/5, preamble12, private sync0x12, normal IQ, +22 dBm requested. These are the existing India bench settings, not a worldwide band configuration. Keep antennas attached to all radios. Continuous receive/relaying consumes more battery than sleeping; this is not a low-power mesh protocol.

Each tracker broadcasts its sensor page to REYAX address 0. Both the gateway and peer can hear it. The peer forwards an original packet once to address3 after a randomized delay. A forwarded packet is never forwarded again. Maximum path: origin → one relay → gateway. There is no fixed rooftop role, route discovery, unlimited flooding, or store-and-forward after a long outage. Transmit queues have eight entries and reject overflow; transmissions wait for modem completion and have a timeout. Collisions or fading can lose samples. Gateway commands are broadcast, and the non-target peer forwards each original command once to its destination. Only the target acts on it. Vibration retains its existing five-second stop and cooldown; `ping` verifies the command path without motor motion.

Wire format: `M1|originHex|bootHex|messageHex|hopHex|{existing JSON}`. Hop is 0 or 1. Boot is a nonzero random session identifier. Identity, boot and message sequence form a bounded duplicate cache key. JSON keeps the original sensor node ID and sequence. Max packet size240bytes; oversized payloads are rejected. No cryptographic authentication/encryption is added: identities are consistency checks, not security. Use a trusted testing environment.

The gateway accepts direct and relayed frames, validates source/hop/origin, counts duplicates, and stores each reading once. Each stored page carries `_mesh` with boot, message, hop, via, RSSI and SNR. RSSI/SNR describe the **last radio hop**, not necessarily the originating node. Local history deduplicates by node, boot/session and sequence and rejects delayed packets from a retired known session. Route appears in the FIELDLINK Power & Radio panel and gateway bench page. Live route means the first accepted copy of the latest reading; it is not a persistent chosen route.

## Build and upload

Use the existing pinned Seeed nRF52 1.1.13, ESP32 3.2.0, RadioLib8.0.0 and ArduinoJson7.4.3 environment. `tracker_dashboard/build.sh` copies the shared protocol and builds one image. Copy `mesh/protocol.h` to `web_dashboard/mesh_protocol.h` before building gateway changes. Both generated copies are checked against the canonical header.

Upload the same tracker image to both known USB serials, then set IDs if needed:
- Node1 replacement: `0D4B14EFDC0FBDF7`
- Node2: `C7ACE6BCC95A303B`
- Gateway: ESP32-S3 `B8:1F:3F:D7:D9:A0`

Always resolve actual serial paths before flashing. Stop `fieldlink-usb-gateway` while using the ESP32 port directly; restart it afterwards. New tracker boards stay radio-disabled until their ID is configured. USB `info` shows identity/status, `mesh` shows relay/duplicate/drop/AT-error counters. Startup retries handle transient modem initialization failures. Existing RF proprietary mode must already be selected, as on these tested modules.

## Verification

`tests/protocol_test.cpp` tests envelope validation, hop/source checks, deduplication, reboot/session separation, oversize rejection and millis wraparound. Local dashboard `tests/mesh.test.mjs` tests route metadata and durable deduplication/reboot handling.

`verify_live.py --output PATH` uses actual RF traffic to check both direct paths, both relay paths, duplicate suppression, and gateway ping/pong through each relay. Gateway USB `meshdrop 1` or `meshdrop 2` deliberately ignores the selected origin's direct packets for at most90seconds; `meshdrop 0` clears it. This is a **software-suppressed direct-path bench test**, not proof of outdoor range. `ping 1 via2` addresses the command to tracker2 for forwarding to tracker1. The returned `receivedHop=1` proves the target received the relayed command. Test filter state is exposed in the gateway snapshot and is cleared on completion.

For the physical deployment, place one tracker on the roof, move the other outside direct gateway coverage, and observe `Via tracker N`, advancing readings, and signal values. Swap the two trackers without changing firmware. GPS needs a real fix; valid NMEA without a fix does not prove positioning. Flash identification and physical motor operation remain separate hardware checks. Existing reverse-polarity incident/charging safety is not certified by this radio test.

## Manufacturer references

REYAX host-MCU relay description: https://reyax.com/application/2
REYAX RYLR993 AT manual, proprietary-mode AT+SEND (address0 broadcast, maximum240 bytes): https://reyax.com/upload/products_download/download_file/RYLR993_AT_Command.pdf
Mirror used when manufacturer PDF was inaccessible: https://robu-prod-media.s3.ap-south-1.amazonaws.com/uploads/2024/07/RYLR993_AT_Command.pdf
The proprietary REYAX air framing (destination LE16, sender LE16, payload length, payload) is based on this project's earlier hardware verification and is retested with the actual gateway.
