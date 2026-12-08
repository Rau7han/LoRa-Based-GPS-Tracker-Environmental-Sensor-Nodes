# XIAO_Plus_schematic

Source: https://wiki.seeedstudio.com/XIAO_BLE/

SHA-256: 3d336e8631e03491602e91b19378923d458f016e100302e7e50fc0982e83735f

Official Plus schematic page 1 and manufacturer KiCad source reviewed. U6 library identifies TLV733P 3.3 V; U2 value BQ25100 and footprint BQ25101. Seeed wiki identifies BQ25101; both standard variants charge to 4.20 V. This identity discrepancy is retained. D4=P0.04 SDA, D5=P0.05 SCL, D6=P1.11 TX, D7=P1.12 RX; D14=P0.09 RX1 and D15=P0.10 TX1 share NFC functions. Existing symbol/footprint retained. Onboard reset has pull-up/capacitor. Battery is connected directly to onboard charger, with external peripheral source selection to avoid peripheral current loading charger output on USB. Original verified footprint is not changed.
