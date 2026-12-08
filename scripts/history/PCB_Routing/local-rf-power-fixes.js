const d=await eda.dmt_SelectControl.getCurrentDocumentInfo();if(d.uuid!=='8b1d187d9af5d565')throw Error('Wrong board');
await eda.pcb_PrimitiveVia.delete(['788f07042768320b','8c1e1a1e4435d516','89d94ea1c9889e74','581ed0c95f3da3ed']);
await eda.pcb_PrimitiveLine.modify('617d313262c7665e',{endY:-13/.0254});
await eda.pcb_PrimitiveLine.create('+3V3_PERIPH',2,-1141.7362,-13/.0254,-1141.7362,-451.1024,.3/.0254);
await eda.pcb_PrimitiveLine.modify('6af3a61d173f0cb2',{layer:2});
await eda.pcb_PrimitiveVia.create('+3V3_PERIPH',-1141.7362,-13/.0254,.305/.0254,.61/.0254);
const rf=(await eda.pcb_PrimitiveLine.getAll()).filter(p=>p.getState_Net()==='GPS_RF');if(rf.length!==8)throw Error('RF inventory changed');
await eda.pcb_PrimitiveLine.delete(rf.map(p=>p.getState_PrimitiveId()));
// Provisional grounded coplanar candidate: 0.90mm, 0.254mm ground gap.
// Assumed h=1.53mm, Er=4.3, copper=0.035mm; NOT manufacturer approved.
const x=1205,y=664.6,ex=1259.9,ey=500.9,by=ey+(ex-x);
const a=await eda.pcb_PrimitiveLine.create('GPS_RF',1,x,y,x,by,.9/.0254);
const b=await eda.pcb_PrimitiveLine.create('GPS_RF',1,x,by,ex,ey,.9/.0254);
return {gps_tracks:[a.getState_PrimitiveId(),b.getState_PrimitiveId()],gps_length_mm:((y-by)+Math.hypot(ex-x,ey-by))*.0254};
