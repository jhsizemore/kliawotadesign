import {additional,rotatingQueue} from './workscanner-queue.mjs';
import {inspect} from './workscanner-pages.mjs';
import {marketplace} from './workscanner-intake.mjs';
import {screen,labels,totals,safeUrl} from './workscanner-screen.mjs';
import {registryDigest} from './workscanner-trust.mjs';
import {vila} from './workscanner-feeds.mjs';

function expect(value,reason){
 if(!value)throw Object.assign(new Error(reason),{status:400});
}
const un=id=>/^\d{3}$/.test(id);

const info=(r,v)=>({...v,...(r.extra?{extra:true,focus:r.focus}:{}),id:r.id,agency:r.agency,office:r.office,role:r.role,url:r.url,name:r.name||r.agency});
function validate(s,v,start){
 expect(s&&v.id===s.id&&v.url===s.url&&s.agency===v.agency&&s.office===v.office&&s.role===v.role,'Source mapping changed.');
 const code=labels.indexOf(v.status),at=Date.parse(v.checked_at);
 expect(code>=0&&typeof v.evidence==='string'&&v.evidence.trim()&&v.evidence.length<=1600,'Provide a valid outcome with evidence for '+s.id);
 expect(v.checked_at===''&&code===5||typeof v.checked_at==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v.checked_at)&&at>=Date.parse(start)&&at<=Date.now()+2000,'Invalid check time for '+s.id);
 expect(Array.isArray(v.notices)&&v.notices.every(safeUrl)&&(code===0)===(v.notices.length>0),'Check match links for '+s.id);
 const hits=(v.hits||[]).slice(0,8).filter(h=>safeUrl(h.url)&&typeof h.title==='string').map(h=>({title:h.title.slice(0,180),url:h.url}));
 const sample=(v.sample||[]).slice(0,4).map(t=>String(t).slice(0,200));
 return {status:v.status,checked_at:v.checked_at,evidence:v.evidence,notices:v.notices,hits,sample};
}
export class Sweeps{
 constructor(db){
   this.db=db;
   this.sql=db.sql;
   this.sql.exec('CREATE TABLE IF NOT EXISTS sweep_runs (id TEXT PRIMARY KEY, summary TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sweep_pages (run TEXT NOT NULL, id TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(run,id))');
 }
 catalog(expanded=false){
   const core=()=>[...this.db.get('directory'),...(this.db.get('pages')||[])];
   if(!expanded)return core();
   return this.full ||= [...core(),...additional(this.db.get('portalIndex'),this.db.get('countryIndex'))];
 }
 expanded(){return this.catalog(true).length>this.catalog().length}
 resetCatalog(){this.full=null;this.lookup=null}
 plan(){
   const catalog=this.catalog(true);
   return {total:catalog.length,extended:catalog.filter(r=>r.extra).length,first:rotatingQueue(catalog,Math.floor((Date.now()+39600000)/86400000)).slice(0,25)};
 }
 history(){
   return this.sql.exec('SELECT summary FROM sweep_runs ORDER BY id DESC LIMIT 60').toArray().map(r=>JSON.parse(r.summary));
 }
 summary(id){return JSON.parse(this.sql.exec('SELECT summary FROM sweep_runs WHERE id=?',id).toArray()[0]?.summary||'null')}
 saveRun(row){this.sql.exec('INSERT OR REPLACE INTO sweep_runs VALUES (?,?)',row.id,JSON.stringify(row))}
 record(run,s,result){this.sql.exec('INSERT OR REPLACE INTO sweep_pages VALUES (?,?,?)',run,s.id,JSON.stringify(result))}
 rows(id){
   expect(this.summary(id),'Unknown sweep.');
   const values=new Map(this.sql.exec('SELECT id,result FROM sweep_pages WHERE run=?',id).toArray().map(x=>[x.id,JSON.parse(x.result)]));
   return this.catalog(this.summary(id).expanded).map(s=>info(s,values.get(s.id)||screen(s,null)));
 }
 finish(id){
   const rows=this.rows(id);
   const summary={id,finished:new Date().toISOString(),processed:rows.length,un:totals(rows.filter(r=>un(r.id))),other:totals(rows.filter(r=>!un(r.id)&&!r.extra))};
   if(this.summary(id).expanded)Object.assign(summary,{expanded:true,extended:totals(rows.filter(r=>r.extra))});
   this.saveRun(summary);return summary;
 }
 async review(b,digest){
   if(b.command==='plan')return this.plan();
   if(b.command==='latest'){
     const id=b.id||this.history()[0]?.id;
     const summary=this.summary(id||'');
     if(!summary)return {summary:null};
     return {summary,rows:this.rows(id)};
   }
   if(b.command==='install'){
     expect(!this.db.get('pages')&&!this.db.get('queue'),'Registry already installed.');
     expect(await digest(JSON.stringify(b.pages))===registryDigest,'Unrecognised source register.');
     expect(new Date(b.id).toISOString()===b.id&&vila(Date.parse(b.id))===vila(),'Use a current, dated log.');
   }else{
     expect(b.command==='publish'&&this.summary(b.id)?.finished,'Scan is missing or still running.');
   }
   return this.db.store.transactionSync(()=>{
     if(b.command==='install'){
       expect(!this.db.get('pages')&&!this.db.get('queue'),'Registry already installed.');
       this.db.put('pages',b.pages);this.resetCatalog();
       this.saveRun({id:b.id});
     }
     const before=this.summary(b.id);
     const catalog=this.catalog(before.expanded),map=new Map(catalog.map(s=>[s.id,s]));
     const patch=b.command==='publish'&&b.changes===true;
     expect(Array.isArray(b.rows)&&(patch||b.rows.length===catalog.length)&&new Set(b.rows.map(v=>v.id)).size===b.rows.length,'Check source IDs and counts.');
     if(b.command==='publish')expect(before.finished===b.version,'The audit has changed. Pull the latest version.');
     for(const row of b.rows){
       const s=map.get(row.id);
       this.record(b.id,s,validate(s,row,b.id));
     }
     return this.finish(b.id);
   });
 }
 async begin(){
   expect(!this.db.get('queue'),'A full scan is already in progress.');
   const expanded=this.expanded(),catalog=this.catalog(expanded),id=new Date().toISOString();
   const ids=rotatingQueue(catalog,Math.floor((Date.now()+39600000)/86400000));
   const summary={id,processed:0,total:catalog.length,expanded,extraCount:catalog.filter(r=>r.extra).length};
   this.db.store.transactionSync(()=>{
     this.saveRun(summary);
     this.db.put('queue',{id,ids,expanded,paused:[]});
   });
   await this.db.store.setAlarm(Date.now()+2000);
   return summary;
 }
 async step(){
   const q=this.db.get('queue');
   if(!q)return;
   // Keep a recovery alarm if a network timeout or isolate restart interrupts this batch.
   await this.db.store.setAlarm(Date.now()+45000);
   const catalog=this.catalog(q.expanded);
   const map=q.expanded?(this.lookup ||= new Map(catalog.map(r=>[r.id,{src:r,host:new URL(r.url).hostname}]))):new Map(catalog.map(r=>[r.id,{src:r,host:new URL(r.url).hostname}]));
   const waiting=[],hosts=new Set(),batch=[];
   for(const id of q.ids){
     if(batch.length>=6){waiting.push(id);continue}
     const {src,host}=map.get(id);
     if(hosts.has(host))waiting.push(id);
     else{hosts.add(host);batch.push({src,host})}
   }
   const done=await Promise.all(batch.map(async({src,host})=>{
     if(!un(src.id)&&marketplace(src))return {src,result:{...screen(src,null),evidence:'Freelance marketplace excluded from tender scans. No listing checked.'}};
     if(q.paused.includes(host))return {src,result:{...screen(src,null),evidence:'Earlier request to this host was rate limited. Left unchecked.'}};
     const {limited,result}=await inspect(src);if(limited)q.paused.push(host);
     return {src,result};
   }));
   this.db.store.transactionSync(()=>{
      for(const {src,result} of done)this.record(q.id,src,result);
      if(waiting.length){
        this.db.put('queue',{...q,ids:waiting});
        this.saveRun({...this.summary(q.id),processed:catalog.length-waiting.length});
      }else{
        this.db.put('queue',null);this.finish(q.id);
      }
   });
   if(waiting.length)await this.db.store.setAlarm(Date.now()+2500);
   else await this.db.schedule();
 }
}
