const d=await eda.dmt_SelectControl.getCurrentDocumentInfo();if(d.uuid!=='8b1d187d9af5d565'||d.documentType!==3)throw Error('Wrong PCB');
const positions=[['7a01b980c0b74a1c',-32.8,-16],['2388b935ca15c779',28.575,-10.414]];
for(const [id] of positions){const p=await eda.pcb_PrimitivePad.get(id);if(!p||p.getState_Net()!=='GND')throw Error('Hole changed');}
const result=[];
for(const [id,x,y] of positions){await eda.pcb_PrimitivePad.modify(id,{x:x/.0254,y:y/.0254,pad:['ELLIPSE',2.2/.0254,2.2/.0254],hole:['ROUND',1.7/.0254]});
 const path=[(x+1.6)/.0254,y/.0254,'L'];for(let i=1;i<=64;i++){const a=i*Math.PI*2/64;path.push((x+1.6*Math.cos(a))/.0254,(y+1.6*Math.sin(a))/.0254);}
 const ring=await eda.pcb_PrimitivePolyline.create('',3,eda.pcb_MathPolygon.createPolygon(path),.15/.0254,false);
 const p=await eda.pcb_PrimitivePad.get(id);result.push({id,x:p.getState_X()*.0254,y:p.getState_Y()*.0254,pad:p.getState_Pad(),hole:p.getState_Hole(),ring:ring.getState_PrimitiveId()});}
return result;
