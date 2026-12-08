// Placement only. Two copper layers already exist; all components on top.
// Future routing: short top-side power/RF loops; bottom ground reference.
board.auto({layers:['top','bottom'],defaultLayer:'top',clearance:0.5,edge:2.5,aspectRatio:0.77,density:0.65,minWidth:36,minHeight:46.5,maxWidth:36,maxHeight:46.5});
boardHole('MH1',{at:anchor('board.top_left'),offset:{x:3.5,y:5},drill:3.2,diameter:3.2,keepout:3.5});
boardHole('MH2',{at:anchor('board.top_right'),offset:{x:-3.5,y:5},drill:3.2,diameter:3.2,keepout:3.5});
boardHole('MH3',{at:anchor('board.right'),offset:{x:-3.5,y:-0.75},drill:3.2,diameter:3.2,keepout:3.5});
boardHole('MH4',{at:anchor('board.left'),offset:{x:3.5,y:-0.25},drill:3.2,diameter:3.2,keepout:3.5});
block('MCU',['U2'],'mcu');
block('LoRa',['U1'],'rf');
block('LoRa_cap',['C9'],'power');
block('GPS',['CN1','C8','J1'],'rf');
block('Environment',['U5','C1','C2'],'sensor',{localLayout:{U5:{x:0,y:0,rotate:0},C1:{x:-3.8,y:1.3,rotate:180},C2:{x:-3.8,y:-1.2,rotate:180}}});
block('Haptics',['U6','C3','C4','MOT1'],'analog');
block('Regulator',['U7','L1','C5','C6','C7','C10'],'power',{localLayout:{U7:{x:0,y:0,rotate:0},L1:{x:-4.3,y:0,rotate:270},C5:{x:-1,y:3.3,rotate:270},C10:{x:4,y:0,rotate:0}}});
block('Supervisor',['U8','R4','R5','C11'],'power');
block('Battery',['P1'],'connector');
block('Power_path',['Q1','D1','R3'],'power');
block('Switch',['U3'],'connector');
block('Expansion',['U4'],'connector');
block('Pullups',['R1','R2'],'generic');
near(pin('R1',1),pin('U4',2),'normal');
near(pin('R2',1),pin('U4',2),'normal');
component('U2').top().rotations(90).edgeMount('top',{overhang:0,face:'any'});
component('U1').top().rotations(180).edgePlace('bottom',{inset:2.5,face:'any',align:'start'});
component('P1').top().rotations(90).edgePlace('right',{inset:2.5,face:'any',align:'start'});
component('U3').top().rotations(270).edgeMount('left',{overhang:1.3,face:'outward',align:'center',offset:-9.5});
component('U4').bottom().edgePlace('right',{inset:2.5,face:'outward',align:'end'});
constraintRegion('GPS_stays_in_lower_area',{allow:{blocks:['MCU','LoRa','LoRa_cap','Environment','Haptics','Regulator','Supervisor','Battery','Power_path','Switch','Expansion','Pullups']},shape:region.rect({anchor:anchor('board.top'),width:42,height:23})});
constraintRegion('XIAO_antenna_margin',{allow:{blocks:['MCU']},layers:['top','bottom'],shape:region.rect({anchor:anchor('board.top'),width:19,height:7,offset:{y:20}})});
// Actual motor body is 10 mm diameter, not its two wire-attachment pads.
component('MOT1').bottom();
near(comp('CN1'),anchor('board.bottom_right'),'high');
near(comp('J1'),anchor('board.bottom'),'high');
near(comp('U5'),anchor('board.left'),'high');
away(comp('U5'),comp('U7'),'high');
away(comp('U5'),comp('U6'),'high');
away(comp('CN1'),comp('U7'),'high');
criticalPair(pin('Q1',3),pin('P1',1),{maxDistance:6,hard:true});
near(comp('U7'),comp('Q1'),'normal');
near(comp('U8'),comp('U7'),'normal');
criticalPair(pin('CN1',11),pin('J1',2),{maxDistance:3,preferFacingPads:true});
// C9 is carrier bulk capacitance; Lite board contains its own local bypass.
criticalPair(pin('U1',1),pin('C9',1),{maxDistance:5,preferFacingPads:true});
criticalPair(pin('CN1',8),pin('C8',1),{maxDistance:3});
corePairs('Environment',[[pin('U5',6),pin('C1',1)],[pin('U5',8),pin('C2',1)]],{maxDistance:2.5});
corePairs('Haptics',[[pin('U6',1),pin('C3',1)],[pin('U6',10),pin('C4',1)]],{maxDistance:2.5});
corePairs('Regulator',[[pin('U7',4),pin('L1',1)],[pin('U7',2),pin('L1',2)],[pin('U7',5),pin('C5',1)],[pin('U7',8),pin('C10',1)]],{maxDistance:4});
capCluster(['C6','C7'],{powerNet:'+3V3_PERIPH',returnNet:'GND',target:pin('U7',1),maxRows:1,gap:0.5});
criticalPair(pin('U8',6),pin('C11',1),{maxDistance:2.5});
silkscreen.designators({height:1,margin:0.25});
solver({grid:0.25,ignoredSignals:['GND'],compactness:'high',preview:false});

// Trial underside assembly; motor body external, pending user preference.
['U6','C3','C4','MOT1','U7','L1','C5','C6','C7','C10','U8','R4','R5','C11','Q1','D1','R3','R1','R2','C9','CN1','C8','J1','U5','C1','C2'].forEach(r=>component(r).bottom());
