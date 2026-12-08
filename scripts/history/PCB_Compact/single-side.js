// Placement only. Two copper layers already exist; all components on top.
// Future routing: short top-side power/RF loops; bottom ground reference.
board.auto({layers:['top','bottom'],defaultLayer:'top',clearance:0.6,edge:2.5,aspectRatio:1.19,density:0.65,minWidth:72,minHeight:48,maxWidth:72,maxHeight:48});
boardHole('MH1',{at:anchor('board.center'),offset:{x:-4,y:7},drill:3.2,diameter:3.2,keepout:3.5});
boardHole('MH2',{at:anchor('board.center'),offset:{x:17,y:15},drill:3.2,diameter:3.2,keepout:3.5});
boardHole('MH3',{at:anchor('board.bottom_left'),offset:{x:5,y:-5},drill:3.2,diameter:3.2,keepout:3.5});
boardHole('MH4',{at:anchor('board.bottom_right'),offset:{x:-4.7,y:-4.7},drill:3.2,diameter:3.2,keepout:3.5});
block('MCU',['U2'],'mcu');
block('LoRa',['U1'],'rf');
block('LoRa_cap',['C9'],'power',{fixed:{reference:'C9',x:-32,y:9,rotate:90}});
block('GPS',['CN1','C8'],'rf',{fixed:{reference:'CN1',x:26.5,y:-13.5,rotate:90},localLayout:{CN1:{x:0,y:0,rotate:0},C8:{x:8.6,y:-3.3,rotate:180}}});
block('GPS_antenna',['J1'],'connector');
block('Environment',['U5','C1','C2'],'sensor',{localLayout:{U5:{x:0,y:0,rotate:0},C1:{x:-3.8,y:1.3,rotate:180},C2:{x:-3.8,y:-1.2,rotate:180}}});
block('Haptics',['U6','C3','C4'],'analog');
block('Motor_leads',['MOT1'],'connector');
near(pin('U6',7),pin('MOT1',2),'high');
block('Regulator',['U7','L1','C5','C6','C7','C10'],'power',{localLayout:{U7:{x:0,y:0,rotate:0},L1:{x:-4.3,y:0,rotate:270},C5:{x:-1,y:3.3,rotate:270},C10:{x:4,y:0,rotate:0}}});
block('Supervisor',['U8','R4','R5','C11'],'power');
block('Battery',['P1'],'connector');
block('Power_path',['Q1','D1','R3'],'power',{fixed:{reference:'Q1',x:-5,y:-15,rotate:0},localLayout:{Q1:{x:0,y:0,rotate:0},D1:{x:-4,y:4,rotate:90},R3:{x:0,y:3,rotate:0}}});
block('Switch',['U3'],'connector');
block('Expansion',['U4'],'connector');
block('Pullups',['R1','R2'],'generic');
near(pin('R1',1),pin('U4',2),'normal');
near(pin('R2',1),pin('U4',2),'normal');
component('U2').top().rotations(90).edgeMount('top',{overhang:0,face:'any',x:11.2});
component('U1').top().rotations(90).edgePlace('top',{inset:0,face:'any',x:-27});
component('P1').top().rotations(90).edgePlace('top',{inset:0,face:'any',x:-5});
component('U3').top().faceAt0('top').rotations(180).edgeMount('bottom',{overhang:0,face:'outward',align:'center'});
component('U4').top().edgePlace('top',{inset:0,face:'outward',x:-13});
component('J1').top().rotations(270).edgePlace('top',{inset:0,face:'any',x:31});
constraintRegion('XIAO_antenna_margin',{allow:{blocks:['MCU']},layers:['top','bottom'],shape:region.rect({anchor:anchor('board.top'),width:19,height:7,offset:{x:11.2,y:20}})});
// Actual motor body is 10 mm diameter, not its two wire-attachment pads.
component('MOT1').top().role('connector').rotations(90).edgePlace('top',{inset:0,face:'any',x:-0.5});
near(comp('CN1'),anchor('board.top_right'),'high');

near(comp('U5'),anchor('board.bottom_right'),'high');
away(comp('U5'),comp('U1'),'high');
away(comp('U5'),comp('U7'),'high');
away(comp('U5'),comp('U6'),'high');
away(comp('CN1'),comp('U7'),'high');
criticalPair(pin('Q1',3),pin('P1',1),{maxDistance:8,hard:true});
near(comp('U7'),comp('Q1'),'normal');
near(comp('U8'),comp('U7'),'normal');
criticalPair(pin('CN1',11),pin('J1',2),{maxDistance:5,hard:true,preferFacingPads:true});
// C9 is carrier bulk capacitance; Lite board contains its own local bypass.
criticalPair(pin('U1',1),pin('C9',1),{maxDistance:7,preferFacingPads:true});
criticalPair(pin('CN1',8),pin('C8',1),{maxDistance:3,hard:true,preferFacingPads:true});
corePairs('Environment',[[pin('U5',6),pin('C1',1)],[pin('U5',8),pin('C2',1)]],{maxDistance:2.5});
corePairs('Haptics',[[pin('U6',1),pin('C3',1)],[pin('U6',10),pin('C4',1)]],{maxDistance:2.5});
corePairs('Regulator',[[pin('U7',4),pin('L1',1)],[pin('U7',2),pin('L1',2)],[pin('U7',5),pin('C5',1)],[pin('U7',8),pin('C10',1)]],{maxDistance:4.2});
capCluster(['C6','C7'],{powerNet:'+3V3_PERIPH',returnNet:'GND',target:pin('U7',1),maxRows:1,gap:0.5});
criticalPair(pin('U8',6),pin('C11',1),{maxDistance:2.5});
silkscreen.designators({height:1,margin:0.25});
solver({grid:0.25,ignoredSignals:['GND'],compactness:'high',preview:false});


['U6','C3','C4','U7','L1','C5','C6','C7','C10','U8','R4','R5','C11','Q1','D1','R3','R1','R2','C9','CN1','C8','J1','U5','C1','C2'].forEach(r=>component(r).top());
