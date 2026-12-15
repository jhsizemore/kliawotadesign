import {channelFor} from '../public/workscanner/origins.js';

export function additional(portals=[],countries={}){
 const places=new Map((countries?.places||[]).map(p=>[p.code,p.name]));
 return [...(portals||[]),...(countries?.rows||[])].filter(r=>!r.existing).map(r=>({
   id:r.id,agency:r.name,office:r.place||places.get(r.code),role:r.category,url:r.url,focus:r.focus,extra:true
 }));
}
// Put a live board from every channel first. Mix the remaining sources one per
// channel per round. Within a channel, current procurement outranks directories.
const anchors=['001','330','Sa1f70082894c','S7b43f78fcb67','002','S200b65a99f73','S00042c203849','Sdf7052e70422'];
function priority(r){
 if(anchors.includes(r.id))return -2;
 if(/\/(?:Public\/Notice\/\d+|procurement-detail\/|notice\/-\/detail\/)/i.test(r.url))return 4;
 if(/Notice board|Tenders|Consultancies|Mixed calls|Suppliers/i.test(r.role))return 0;
 if(/Public listing|Bid system/i.test(r.role))return 1;
 return 2;
}
export function rotatingQueue(entries,day){
 const buckets=new Map();
 for(const r of entries){
   const group=channelFor(r);
   if(!buckets.has(group))buckets.set(group,[]);
   buckets.get(group).push(r);
 }
 const channels=[...buckets.values()];
 const ids=[];
 for(const rows of channels){
   const offset=day%rows.length;
   rows.push(...rows.splice(0,offset));
   rows.sort((a,b)=>priority(a)-priority(b));
 }
 for(let i=0;i<Math.max(0,...channels.map(a=>a.length));i++)
   for(const group of channels)if(group[i])ids.push(group[i].id);
 return ids;
}
