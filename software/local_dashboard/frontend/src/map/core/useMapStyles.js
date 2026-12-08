import { useEffect, useState, useMemo } from 'react';
import { useTheme } from '@mui/material';
import { layers, namedFlavor } from '@protomaps/basemaps';
export function useOfflineMaps(){
 const [regions,setRegions]=useState([]);
 const [selected,setSelected]=useState(localStorage.getItem('fieldlink-region')||'');
 useEffect(()=>{let live=true;fetch('/offline-maps/manifest.json').then(r=>r.ok?r.json():{regions:[]}).then(d=>{if(live)setRegions(d.regions||[]);}).catch(()=>{});const change=()=>setSelected(localStorage.getItem('fieldlink-region')||'');window.addEventListener('fieldlink-region',change);return()=>{live=false;window.removeEventListener('fieldlink-region',change);};},[]);
 const active=selected==='overview'?null:(regions.find(r=>r.id===selected)||regions[0]||null);
 function select(id){localStorage.setItem('fieldlink-region',id);window.dispatchEvent(new Event('fieldlink-region'));}
 return {regions,active,select};
}
export const localStyle = (dark = true,region = null) => {
 const style={version:8,sources:{countries:{type:'geojson',data:'/maps/world.geojson',attribution:'Natural Earth · public domain'}},layers:[
  {id:'overview-water',type:'background',paint:{'background-color':dark?'#101d2b':'#dceaf1'}},
  {id:'overview-land',type:'fill',source:'countries',paint:{'fill-color':dark?'#1e303e':'#f4f6ef'}},
  {id:'overview-borders',type:'line',source:'countries',paint:{'line-color':dark?'#40525d':'#acbdc6','line-width':.7}},
 ]};
 if(region){
  style.glyphs=`${location.origin}/offline-maps/assets/fonts/{fontstack}/{range}.pbf`;
  style.sprite=`${location.origin}/offline-maps/assets/sprites/v4/${dark?'dark':'light'}`;
  style.sources.region={type:'vector',url:`pmtiles://${location.origin}/offline-maps/${encodeURIComponent(region.file)}`,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Protomaps',bounds:region.bounds};
  style.layers.push(...layers('region',namedFlavor(dark?'dark':'light'),{lang:'en'}).filter(l=>l.type!=='background'));
 }
 return style;
};
export default () => {
 const theme=useTheme();const {active}=useOfflineMaps();
 return useMemo(()=>['local','osm'].map(id=>({id,title:active?`Offline · ${active.name}`:'Offline world overview',style:localStyle(theme.palette.mode==='dark',active),available:true})),[active,theme.palette.mode]);
};
