const d=await eda.dmt_SelectControl.getCurrentDocumentInfo();if(d.uuid!=='7584e8f37437a51f')throw Error('Wrong sheet');
const cs=await eda.sch_PrimitiveComponent.getAll();
const f=cs.find(c=>c.getState_ComponentType()==='netflag'&&c.getState_Net()==='GND'&&c.getState_X()===1475&&c.getState_Y()===440);if(!f)throw Error('Ground flag absent');
await eda.sch_PrimitiveComponent.delete(f.getState_PrimitiveId());await eda.sch_PrimitiveWire.delete('24538cfdef214708');
const w=await eda.sch_PrimitiveWire.create([1510,495,1490,495,1490,580,1360,580,1360,535],'GND');if(!w)throw Error('Wire failed');await eda.sch_PrimitiveComponent.createNetFlag('Ground','GND',1360,535,0);
for(const a of await eda.sch_PrimitiveAttribute.getAll(w.getState_PrimitiveId()))if(a.getState_Key()==='Name')await eda.sch_PrimitiveAttribute.modify(a.getState_PrimitiveId(),{valueVisible:false});
await eda.sch_PrimitiveAttribute.modify('90883b1164c44800',{value:'={Value}'});
await eda.sch_PrimitiveAttribute.modify('245f2e75610e425c',{value:'={Manufacturer Part}',x:1350,y:-335});
const unused={'U2':['2','3','4','11','10','9','15','16','17','20','21','22','23','24','25','12'],'CN1':['4','5','7','9','13','14','15','16','17','18'],'U3':['3'],'U8':['4']};
const power=cs.find(c=>c.getState_ComponentType()==='netflag'&&c.getState_Net()==='+3V3_XIAO');if(!power)throw Error('XIAO output flag missing');await eda.sch_PrimitiveComponent.delete(power.getState_PrimitiveId());await eda.sch_PrimitiveWire.delete('b72483e45cae1b42');
const marked=[];for(const [ref,numbers] of Object.entries(unused)){const c=cs.find(c=>c.getState_Designator()===ref);const pins=await c.getAllPins();for(const n of numbers){const p=pins.find(p=>p.getState_PinNumber()===n);if(!p)throw Error('Pin absent '+ref+'.'+n);const edit=p.toAsync();edit.setState_NoConnected(true);await edit.done();marked.push(ref+'.'+n);}}
await eda.sch_PrimitiveText.create(1335,680,'U.FL / MHF1 antenna connector',0,'#303030',null,5,false,false,false,1);
return{noConnects:marked,restoredSupplierAttributes:['J1','U4'],removedUnusedRail:'U2.12 +3V3_XIAO'};
