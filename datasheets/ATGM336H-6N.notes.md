# ATGM336H-6N

Source: https://cdn.robotshop.com/media/M/Mst/RB-Mst-429/pdf/m5stack_atomic_gps_base_v2_0_atgm336h_atgm336h6n.pdf

SHA-256: 7b1c10193709d7600e0234445a1c15603bf3443e14780ecde4818091ec2eda32

Manufacturer Zhongke Micro manual mirrored by distributor. Pages 2,8–10,12–13 reviewed, including -74 family member. VCC 2.7–3.6 V, typical 42 mA at 3.3 V. VBAT 1.5–3.6 V, never raw 4.2 V battery. VCC pin8, VBAT6, GND1/10/12; TXD0=2 RXD0=3; RF_IN11; VCC_RF14 output. Reserved7/13/15/18 open. nRESET9 unused open. ON/OFF5 left open as reference. 10 uF local capacitor. Active antenna text explicitly says internal RF bias inductor and direct RF_IN connection, short protection around 50 mA, active gain15–30dB. Reference drawing inconsistently shows external47nH. Chosen direct RF_IN U.FL follows text; verify module hardware revision/internal bias before fitting antenna. Antenna assumed active3.3 V; exact user antenna unconfirmed. Auxiliary UART and PPS unused.
