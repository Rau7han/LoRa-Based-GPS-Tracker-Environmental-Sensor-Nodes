stack({boardThicknessMm:1.6,fallbackCopperThicknessOz:1,layers:[{kind:'copper',name:'TOP'},{kind:'copper',name:'BOTTOM'}]});
onlyNets('GND');
powerNet('GND',{maxCurrentA:0.6,maxTempRiseC:10,viaPreference:'avoid'});
runAll();
