const d=await eda.dmt_SelectControl.getCurrentDocumentInfo();if(d.uuid!=='8b1d187d9af5d565')throw Error('Wrong board');
const dims=await eda.pcb_PrimitiveDimension.get(['f295757bdd86d6b0','3ae46aa154931b3d']);if(dims.length!==2)throw Error('Dimension inventory changed');
const h=await eda.pcb_PrimitiveDimension.modify('f295757bdd86d6b0',{coordinateSet:[18,23.25,23,23.25,23,-23.25,18,-23.25].map(x=>x/0.0254),precision:2});
const w=await eda.pcb_PrimitiveDimension.modify('3ae46aa154931b3d',{coordinateSet:[-18,23.25,-18,29,18,29,18,23.25].map(x=>x/0.0254),precision:2});
return {dimensions:[h,w].map(x=>({id:x.getState_PrimitiveId(),coords:x.getState_CoordinateSet(),unit:x.getState_Unit()}))};
