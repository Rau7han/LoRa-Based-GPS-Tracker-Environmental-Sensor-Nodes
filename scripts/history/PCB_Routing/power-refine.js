// Ordinary power refinement only. Provisional 1 oz copper, not RF impedance approval.
stack({boardThicknessMm:1.6,fallbackCopperThicknessOz:1,layers:[{kind:'copper',name:'TOP'},{kind:'copper',name:'BOTTOM'}]});
onlyNets('VBAT','VBUS','VSYS','+3V3_PERIPH');
clearRouting({nets:['VBAT','VBUS','VSYS','+3V3_PERIPH'],items:['tracks','vias']});
powerNet('VBAT',{maxCurrentA:0.8,maxTempRiseC:10,priority:'critical',viaPreference:'avoid'});
powerNet('VBUS',{maxCurrentA:0.8,maxTempRiseC:10,priority:'critical',viaPreference:'avoid'});
powerNet('VSYS',{maxCurrentA:0.8,maxTempRiseC:10,priority:'critical',viaPreference:'avoid'});
powerNet('+3V3_PERIPH',{maxCurrentA:0.6,maxTempRiseC:10,priority:'critical',viaPreference:'avoid'});
runAll();
