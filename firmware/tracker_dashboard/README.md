# Tracker sensor and motor firmware

Build for the exact Seeed XIAO nRF52840 Sense Plus target with core 1.1.13. `build.sh` now generates one identical mesh image. Configure persistent IDs with USB `node 1` or `node 2`; either tracker can relay. See `../mesh/README.md`. Both trackers require attached LoRa antennas before running: telemetry transmits automatically at 866 MHz / +22 dBm requested.

See ../web_dashboard/README.md for setup, radio format, telemetry and validation limits. `tracker_dashboard.ino` implements telemetry and motor commands; `sensors.h` contains the existing bench sensor routines adapted for continuous sampling; `imu_bus.h` is the bounded internal I2C bus. `src/PDM/` preserves the LGPL-licensed Arduino/Seeed PDM implementation and the local DMA initialization change. No shared Arduino installation files were modified.

Vibration is limited to five seconds by the tracker loop and has a ten-second cooldown. The radio protocol is unencrypted and intended only for a controlled bench. If an I2C motor-stop write fails, the serial console reports failure; the current radio stop acknowledgement is not independent proof of physical stopping. Disconnect peripheral power in that fault case.
