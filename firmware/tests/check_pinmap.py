"""Cross-check firmware wiring requirements against the archived PCB net table."""
import csv
from pathlib import Path
root=Path(__file__).resolve().parents[2]
with (root/'docs/bom-and-pinouts/PCB_Routing/All_pinouts.csv').open() as f:
    nets={(r['Component'],r['Pin']):r['Connected net'] for r in csv.DictReader(f)}
expected={('U2','1'):'LORA_RESET_N',('U2','5'):'I2C_SDA',('U2','6'):'I2C_SCL',
 ('U2','7'):'LORA_RX',('U2','8'):'LORA_TX',('U2','18'):'GPS_TX',('U2','19'):'GPS_RX',
 ('U2','26'):'RUN_EN',('U3','1'):'RUN_EN',('U3','2'):'GND',('U6','7'):'MOTOR_P',('U6','9'):'MOTOR_N'}
for pin,net in expected.items():assert nets[pin]==net,(pin,net,nets[pin])
print(f'{len(expected)} hardware pin/net assignments match the bench wiring specification')
