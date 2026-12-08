const doc=await eda.dmt_SelectControl.getCurrentDocumentInfo();if(doc.uuid!=='7584e8f37437a51f')throw Error('Wrong sheet');
const plan=JSON.parse(inputs.plan); const cs=await eda.sch_PrimitiveComponent.getAll();const byId=new Map(cs.map(c=>[c.getState_PrimitiveId(),c]));
for(const p of plan.powerFlags){const c=byId.get(p.id);if(!c||c.getState_Net()!==p.net)throw Error('Flag changed');}
for(const p of plan.attributes){await eda.sch_PrimitiveAttribute.modify(p.id,p.property);}
for(const id of plan.rotateFlags)await eda.sch_PrimitiveComponent.modify(id,{rotation:0});
for(const p of plan.powerFlags){await eda.sch_PrimitiveComponent.delete(p.id);await eda.sch_PrimitiveComponent.createNetFlag('Power',p.net,p.x,p.y,0);}
const u1=cs.find(c=>c.getState_Designator()==='U1');await eda.sch_PrimitiveComponent.modify(u1.getState_PrimitiveId(),{manufacturer:'REYAX',manufacturerId:'RYLR993_Lite'});
const u2=cs.find(c=>c.getState_Designator()==='U2');await eda.sch_PrimitiveComponent.modify(u2.getState_PrimitiveId(),{manufacturer:'Seeed Studio',manufacturerId:'XIAO nRF52840 Sense Plus'});
const texts=await eda.sch_PrimitiveText.getAll();for(const t of texts){await eda.sch_PrimitiveText.modify(t.getState_PrimitiveId(),{bold:true});}
return {document:doc.uuid,attributesChanged:plan.attributes.length,powerFlags:plan.powerFlags.length,rotatedFlags:plan.rotateFlags.length,xiaoFootprint:u2.getState_Footprint()};
