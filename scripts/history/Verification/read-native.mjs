import {connect} from '/home/raushan/.codex/skills/easyeda-copilot/scripts/runtime/dist/lib/node/index.mjs';
import {writeFile} from 'node:fs/promises';
const s=await connect({instanceId:'f731289a-c80b-442a-9ab9-a707a4a604e4',documentUuid:'7584e8f37437a51f',timeoutMs:15000});
try { const f=await s.eda.sch_ManufactureData.getSvgFile('progress.svg'); if(f)await writeFile('/home/raushan/LoRa_GPS_Schematic/Verification/progress.svg',Buffer.from(await f.arrayBuffer())); console.log({checkpoint:s.lastCheckpoint,size:f?.size}); }finally {await s.close();}
