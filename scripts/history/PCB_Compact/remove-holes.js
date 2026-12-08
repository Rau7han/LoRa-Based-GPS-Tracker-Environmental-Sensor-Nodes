const d=await eda.dmt_SelectControl.getCurrentDocumentInfo();if(d.uuid!=='8b1d187d9af5d565')throw Error('Wrong board');
const ids=['4c757eaa535873d3','5c13e879bf9a6903','239c8a6b91a54e99','15d0107b439102bc'];
const ps=await eda.pcb_PrimitivePad.get(ids);if(ps.length!==4||ps.some(p=>p.getState_Metallization()||Math.abs(p.getState_Hole()[1]*0.0254-3.2)>0.01))throw Error('Mount hole precondition changed');
const cs=await eda.pcb_PrimitiveComponent.getAll();if(cs.length!==31)throw Error('Component inventory changed');
return {removedOldMountingHoles:await eda.pcb_PrimitivePad.delete(ids)};
