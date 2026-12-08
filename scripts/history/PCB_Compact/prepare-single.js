const d=await eda.dmt_SelectControl.getCurrentDocumentInfo();if(d.uuid!=='8b1d187d9af5d565')throw Error('Wrong board');
const ids=['e89584f6230f636e','1abd66e9c9f99aa6','17f9497d2f67cf50','04cac13d323748fc'];
const ps=await eda.pcb_PrimitivePad.get(ids);if(ps.length!==4||ps.some(p=>p.getState_Metallization()||Math.abs(p.getState_Hole()[1]*0.0254-3.2)>0.01))throw Error('Mount hole precondition changed');
const cs=await eda.pcb_PrimitiveComponent.getAll();if(cs.length!==31)throw Error('Component inventory changed');
return {removedOldMountingHoles:await eda.pcb_PrimitivePad.delete(ids)};
