import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {localStyle} from '../frontend/src/map/core/useMapStyles.js';
const require=createRequire(new URL('../frontend/package.json',import.meta.url));const {validateStyleMin}=require('@maplibre/maplibre-gl-style-spec');
test('Both offline styles validate and reference only local data assets',()=>{
 globalThis.location={origin:'http://localhost:8082'};
 for(const dark of [true,false])for(const region of [null,{file:'bengaluru.pmtiles',bounds:[77.35,12.7,77.85,13.25]}]){
  const s=localStyle(dark,region);assert.deepEqual(validateStyleMin(s).map(e=>e.message),[]);
  if(region){assert(s.glyphs.startsWith(location.origin));assert(s.sprite.startsWith(location.origin));assert(s.sources.region.url.startsWith('pmtiles://'+location.origin));}
 }
});
