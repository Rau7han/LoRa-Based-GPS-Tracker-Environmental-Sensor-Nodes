stack({boardThicknessMm:1.6,fallbackCopperThicknessOz:1,layers:[{kind:'copper',name:'TOP'},{kind:'copper',name:'BOTTOM'}]});
onlyNets('VSYS','LORA_RESET_N');
clearRouting({nets:['VSYS','LORA_RESET_N'],items:['tracks','vias']});
powerNet('VSYS',{maxCurrentA:0.8,maxTempRiseC:10,priority:'critical',viaPreference:'avoid'});
runAll();
