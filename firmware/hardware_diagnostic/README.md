# Hardware fault diagnostic

For XIAO nRF52840 Sense Plus, Seeed nRF52 core 1.1.13. Derived from the existing tracker firmware and its licensed PDM sources. Battery must remain disconnected after the reverse-polarity incident. Stop immediately if anything heats up.

Uses bounded software I2C for identity/status checks, rather than the hardware Wire transactions that can stall. Tests BME280 identity, DRV2605L status, IMU sample, LoRa AT response (no RF transmission), GPS NMEA at both existing baud rates, microphone capture, flash read, ADC and LEDs. Does not test motor movement, calibrated environmental measurements, RF delivery, charging, regulator loading or electrical safety. No UICR writes. Leaves dashboard firmware unchanged.
