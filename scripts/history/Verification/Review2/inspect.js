const doc=await eda.dmt_SelectControl.getCurrentDocumentInfo();
const cs=await eda.sch_PrimitiveComponent.getAll();
const as=await eda.sch_PrimitiveAttribute.getAll();
const ts=await eda.sch_PrimitiveText.getAll();
const rs=await eda.sch_PrimitiveRectangle.getAll();
const ws=await eda.sch_PrimitiveWire.getAll();
return {wires:ws.map(w=>({id:w.getState_PrimitiveId(),net:w.getState_Net(),line:w.getState_Line()})),doc,components:cs.map(c=>({id:c.getState_PrimitiveId(),ref:c.getState_Designator(),name:c.getState_Name(),type:c.getState_ComponentType(),net:c.getState_Net(),x:c.getState_X(),y:c.getState_Y(),rotation:c.getState_Rotation(),footprint:c.getState_Footprint(),manufacturer:c.getState_Manufacturer(),mpn:c.getState_ManufacturerId()})),attributes:as.map(a=>({id:a.getState_PrimitiveId(),parent:a.getState_ParentPrimitiveId(),key:a.getState_Key(),value:a.getState_Value(),x:a.getState_X(),y:a.getState_Y(),rotation:a.getState_Rotation(),size:a.getState_FontSize()})),texts:ts.map(t=>({id:t.getState_PrimitiveId(),text:t.getState_Content(),x:t.getState_X(),y:t.getState_Y()})),rectangles:rs.map(r=>({id:r.getState_PrimitiveId(),x:r.getState_TopLeftX(),y:r.getState_TopLeftY(),w:r.getState_Width(),h:r.getState_Height()}))};
