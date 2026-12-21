import {families} from '../public/workscanner/origins.js';
import { Sweeps } from './workscanner-sweeps.mjs';
import { reviewDigest } from './workscanner-trust.mjs';
import { portalDigest } from './workscanner-index.mjs';
import { countryDigest } from './workscanner-countries.mjs';
import { setupDigest } from './workscanner-setup.mjs';
import { feeds, collect, vila } from './workscanner-feeds.mjs';
import {marketplace,tenderIssue} from './workscanner-intake.mjs';

const ROOT='/workscanner';
const secureHeaders={
  'Cache-Control':'private, no-store',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow',
  'Content-Security-Policy':"default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'"
};
export async function routeScanner(request,env){
  const url=new URL(request.url);
  if(url.pathname!==ROOT && !url.pathname.startsWith(ROOT+'/'))return null;
  if(url.pathname.startsWith(ROOT+'/api/')){
    if(!['GET','POST'].includes(request.method))return reply({error:'Unsupported method'},405);
    if(request.method==='POST' && (request.headers.get('origin')!==url.origin ||
      request.headers.get('content-type')?.split(';')[0]!=='application/json'))return reply({error:'Invalid request origin'},403);
    if(request.headers.get('Sec-Fetch-Site')==='cross-site')return reply({error:'Cross-site request refused'},403);
    return env.WORKSCANNER.get(env.WORKSCANNER.idFromName('studio')).fetch(request);
  }
  if(url.pathname===ROOT)url.pathname+='/';
  const asset=await env.ASSETS.fetch(new Request(url,request));
  const headers=new Headers(asset.headers);
  for(const [k,v] of Object.entries(secureHeaders))headers.set(k,v);
  return new Response(asset.body,{status:asset.status,headers});
}
const reply=(data,status=200,cookies=[])=>{
  const headers=new Headers({...secureHeaders,'Content-Type':'application/json; charset=utf-8'});
  for(const c of cookies)headers.append('Set-Cookie',c);
  return new Response(JSON.stringify(data),{status,headers});
};
const cookie=(name,value,seconds)=>name+'='+value+'; Path=/workscanner/api/; Max-Age='+seconds+'; HttpOnly; SameSite=Strict; Secure';
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const token=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
async function passwordHash(password,salt){
  const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),hash:'SHA-256',iterations:100000},key,256));
}
function matches(a,b){
  if(!a || !b || a.length!==b.length)return false;
  let v=0;
  for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);
  return v===0;
}
function check(ok,message,status=400){
  if(!ok)throw Object.assign(new Error(message),{status});
}
const stages=['New','Pursuing','Submitted','Won','Lost','Passed'];
const categories=['Design','Editorial','Tender','Job','Proposal','Competition','Licensing','Retainer','Other'];
const fit=['Check fit','Ready','Needs approval','On hold','Excluded'];
const done=s=>['Submitted','Won','Lost'].includes(s);
const scoreKeys=['applyScore','researchScore','wildScore'];
const fields={discovery:160,channel:55,revenue:16,currency:3,selection:650,eligibility:650,shelved:10,applyScore:3,researchScore:3,wildScore:3,buyer:220,title:400,category:30,fit:24,region:100,stage:16,fee:300,bid:110,effort:80,window:120,dueNote:90,basis:650,source:160,url:1600,receipt:1600,reference:150,notes:6500,next:500,found:10,due:10,time:5,sent:10,follow:10,group:150};
function validUrl(s,mail=false){
  try{const u=new URL(s);return !u.username && !u.password && (['http:','https:'].includes(u.protocol)||(mail && u.protocol==='mailto:')) && !/[\r\n]/.test(s)}
  catch{return false}
}
function clean(o,old){
  const job={};
  check(o && typeof o==='object','Expected an opportunity.');
  for(const [field,max] of Object.entries(fields)){
    const val=String(o[field]??'').trim();
    check(val.length<=max,'Shorten '+field+' to '+max+' characters.');
    job[field]=val;
  }
  for(const key of scoreKeys)check(!job[key]||/^(100|[1-9]?\d)$/.test(job[key]),'Enter a whole score from 0 to 100.');
  job.stage||='New';job.fit||='Check fit';job.category||='Other';job.found||=vila();job.source||='Manual';
  check(!job.channel||families.includes(job.channel),'Choose a source group.');
  job.currency=job.currency.toUpperCase();
  if(job.revenue)check(/^\d{1,11}(?:\.\d{1,2})?$/.test(job.revenue)&&/^[A-Z]{3}$/.test(job.currency),'Enter revenue and a three-letter currency such as VUV.');
  check(job.buyer && job.title,'Enter a buyer and a title.');
  check(stages.includes(job.stage)&&categories.includes(job.category)&&fit.includes(job.fit),'Invalid stage, category or review status.');
  check(!job.url||validUrl(job.url,true),'Use an http, https or mailto link.');
  check(!job.receipt||validUrl(job.receipt),'Use an http or https receipt link.');
  if(done(job.stage))job.sent ||= old?.sent || vila();
  else job.sent=job.group='';
  if(old)job.shelved=old.shelved||'';
  for(const k of ['found','sent','due','follow','shelved']){
    const s=job[k];
    if(s)check(/^\d{4}-\d\d-\d\d$/.test(s)&&isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s),'Invalid date for '+k+'.');
  }
  check(job.shelved<=vila(),'Invalid set-aside date.');
  check(job.found<=vila() && job.sent<=vila() && (!job.sent||job.sent>=job.found),'Check the discovery and submission dates.');
  check(!job.time||(job.due && /^([01]\d|2[0-3]):[0-5]\d$/.test(job.time)),'Add a closing date for this time.');
  job.id=old?.id||crypto.randomUUID();
  job.rev=(old?.rev||0)+1;
  job.updated=new Date().toISOString();
  job.history=old?.history||[];
  if(old?.stage!==job.stage) job.history=[...job.history,{stage:job.stage,date:old?vila():job.sent||job.found}].slice(-80);
  return job;
}
function keys(j){
  const norm=s=>s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'');
  const out=['name:'+norm(j.buyer)+'|'+norm(j.title)];
  if(j.reference)out.push('ref:'+norm(j.buyer)+'|'+norm(j.reference));
  if(/ungm\.org\/public\/notice\/\d+|weworkremotely\.com\/remote-jobs\/|vanuatuwok\.vu\/jobs\/|wokikik\.com\/\d{4}\//i.test(j.url))out.push('uri:'+j.url.split(/[?#]/)[0].replace(/\/$/,'').toLowerCase());
  if(j.category==='Job' && j.region==='Vanuatu')out.push('vu:'+norm(j.title)+'|'+j.found);
  return out;
}
export class Workscanner {
  constructor(ctx){
    this.store=ctx.storage;
    this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS config(k TEXT PRIMARY KEY, v TEXT NOT NULL); CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sessions(k TEXT PRIMARY KEY, expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS scans(at TEXT PRIMARY KEY, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS audits(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
  }
  get sweeps(){return this._sweeps||=new Sweeps(this)}
  get(k){return JSON.parse(this.sql.exec('SELECT v FROM config WHERE k=?',k).toArray()[0]?.v||'null')}
  put(k,v){this.sql.exec('INSERT OR REPLACE INTO config VALUES(?,?)',k,JSON.stringify(v))}
  jobs(){return this.sql.exec('SELECT body FROM jobs').toArray().map(r=>JSON.parse(r.body))}
  save(j){this.sql.exec('INSERT OR REPLACE INTO jobs VALUES(?,?)',j.id,JSON.stringify(j))}
  ingest(list,restricted=false){
    check(Array.isArray(list)&&list.length<=600,'Use a JSON array of up to 600 leads.');
    const seen=new Set(this.jobs().flatMap(keys));
    let added=0,duplicates=0;
    const skipped={marketplace:0,unreviewed:0,closed:0};
    for(const o of list){
      if(marketplace(o||{})){skipped.marketplace++;continue}
      const j=clean(restricted?{...o,stage:'New',fit:'Check fit',receipt:'',revenue:'',currency:'',shelved:'',applyScore:'',researchScore:'',wildScore:''}:o);
      const k=keys(j);
      if(k.some(x=>seen.has(x))){duplicates++;continue}
      if(restricted){
        const issue=tenderIssue(j);
        if(issue){skipped[issue]++;continue}
      }
      this.save(j);k.forEach(x=>seen.add(x));added++;
    }
    return {added,duplicates,skipped};
  }
  async schedule(){
    let next=Date.parse(vila()+'T08:00:00+11:00');
    if(next<=Date.now())next+=86400000;
    await this.store.setAlarm(next);
  }
  async alarm(){
    if(this.get('queue'))return this.sweeps.step();
    await this.schedule();
    await this.sweeps.begin();
    await this.scan();
  }
  async scan(){
    const now=Date.now();
    check(!this.running || now-this.running>90000,'A scan is already running.',409);
    this.running=now;
    try{
      const results=await Promise.allSettled(feeds.map((_,i)=>collect(i)));
      const at=new Date().toISOString();
      const report=results.map((result,i)=>{
        const [name,url]=feeds[i];
        if(result.status!=='fulfilled')return {name,url,error:String(result.reason.message).slice(0,100)};
        try{
          const {leads,checked}=result.value;
          // Feeds surface possible tender notices for the morning review only.
          // They cannot establish eligibility or the buyer's assessment process.
          return {name,url,checked,added:0,duplicates:0,candidates:leads.length};
        }catch{return {name,url,error:'Cannot import listings'}}
      });
      this.sql.exec('INSERT INTO scans VALUES (?,?)',at,JSON.stringify(report));
      return {at,report};
    }finally{this.running=0}
  }
  async fetch(req){
    try{return await this.handle(req)}
    catch(e){return reply({error:e.status?e.message:'Could not complete this request.'},e.status||500)}
  }
  async handle(req){
    const action=new URL(req.url).pathname.slice((ROOT+'/api/').length);
    const post=req.method==='POST';
    check(post||['state','directory','audit','sweep','portals','countries'].includes(action),'Method not allowed.',405);
    const cookies=Object.fromEntries((req.headers.get('Cookie')||'').split(/;\s*/).map(s=>s.split('=')));
    const [session,device]=await Promise.all([digest(cookies.ws_session||''),digest(cookies.ws_device||'')]);
    let b={};
    if(post){
      const limit=action==='review'?12500000:3800000;
      check(Number(req.headers.get('content-length')||0)<limit,'Upload too large.',413);
      const raw=await req.text();
      check(raw.length<limit,'Upload too large.',413);
      try{b=JSON.parse(raw)}catch{check(false,'Expected JSON.')}
      check(b&&typeof b==='object','Expected JSON.');
    }
    // Temporary owner-requested rotation for the existing production starter only.
    // Store only the verifier. A password change permanently disables this path.
    if(new URL(req.url).origin==='https://kliawota.design'){
      const current=this.get('auth');
      if(current?.device && !current.starterRotation){
        this.store.transactionSync(()=>{
          const next={...current,device:'449f5a5df11435d34a5313fd76aaaf312b6628ac039d3c5d3e043f353c48036f',starterRotation:'2026-12-21'};
          this.put('auth',next);
          check(this.get('auth')?.device===next.device,'Could not update starter link.',503);
        });
      }
    }
    const auth=this.get('auth');
    if(action==='init' && !auth){
      check(matches(await digest(b.key||''),setupDigest), 'Setup unavailable.',403);
      check(b.password && b.device?.length>=40 && b.feed?.length>=40 && b.directory?.length===441,'Invalid initial data.');
      const salt=token();
      const initial={salt,hash:await passwordHash(b.password,salt),device:await digest(b.device),feed:await digest(b.feed)};
      const counts=this.store.transactionSync(()=>{
        check(!this.get('auth'),'Already configured.',409);
        this.put('auth',initial);this.put('directory',b.directory);
        return this.ingest(b.jobs);
      });
      await this.schedule();
      return reply(counts);
    }
    check(auth,'Workspace awaiting configuration.',503);
    if(action==='device'){
      check(auth.device && matches(await digest(b.key||''),auth.device),'This starter link is no longer valid.',403);
      return reply({ok:true},200,[cookie('ws_device',b.key,2592000)]);
    }
    const needsLink=!!auth.device&&!matches(device,auth.device);
    if(action==='login'||action==='password'){
      check(!needsLink,'Open the private starter link on this device first.',403);
      const changing=action==='password';
      if(changing)this.requireSession(session);
      const attempt=this.get('attempt')||{};
      const limit=Date.now()-attempt.start<900000?attempt:{start:Date.now(),count:0};
      check(limit.count<6,'Too many attempts. Wait 15 minutes and try again.',429);
      limit.count++;this.put('attempt',limit);
      check(typeof b.password==='string'&&b.password.length<=256,'Invalid login.',401);
      const hash=await passwordHash(b.password,auth.salt);
      check((changing||b.username==='admin')&&matches(hash,auth.hash),'Incorrect username or password.',401);
      const newToken=token(),key=await digest(newToken);
      let replacement;
      if(changing){
        check(typeof b.next==='string'&&b.next.length>=10&&b.next.length<=256&&b.next!==b.password,'Choose a different password with at least 10 characters.');
        const salt=token();
        replacement={...auth,salt,hash:await passwordHash(b.next,salt),device:null};
      }
      const age=7*86400;
      this.store.transactionSync(()=>{
        check(this.get('auth').salt===auth.salt,'Sign in again.',401);
        if(changing){
          this.requireSession(session);
          this.put('auth',replacement);
          this.sql.exec('DELETE FROM sessions');
        }
        this.put('attempt',null);
        this.sql.exec('DELETE FROM sessions WHERE expires<=? OR k=?',Date.now(),session);
        this.sql.exec('INSERT INTO sessions VALUES(?,?)',key,Date.now()+age*1000);
      });
      return reply({ok:true},200,[cookie('ws_session',newToken,age),...(changing?[cookie('ws_device','',0)]:[])]);
    }
    if(action==='review'){
      check(matches(await digest(req.headers.get('X-Review-Key')||''),reviewDigest),'Invalid review credential.',403);
      if(b.command==='countries'){
        check(b.data&&Array.isArray(b.data.rows)&&matches(await digest(JSON.stringify(b.data)),countryDigest),'Country edition mismatch.',400);
        this.put('countryIndex',b.data);this.sweeps.resetCatalog();
        return reply({count:b.data.rows.length});
      }
      if(b.command==='index'){
        check(Array.isArray(b.rows)&&b.rows.length===1870&&matches(await digest(JSON.stringify(b.rows)),portalDigest),'Portal edition mismatch.',400);
        this.put('portalIndex',b.rows);this.sweeps.resetCatalog();
        return reply({count:b.rows.length});
      }
      const out=await this.sweeps.review(b,digest);
      return reply(out);
    }
    if(action==='inbox'){
      check(matches(await digest(req.headers.get('X-Scanner-Key')||''),auth.feed),'Invalid import key.',403);
      return reply(this.store.transactionSync(()=>this.ingest(b.jobs,true)));
    }
    if(action==='logout'){
      this.sql.exec('DELETE FROM sessions WHERE k=?',session);
      return reply({ok:true},200,[cookie('ws_session','',0)]);
    }
    if(action==='state'&&!this.hasSession(session))return reply({signedIn:false,needsLink});
    this.requireSession(session);
    if(action==='state'){
      const scans=this.sql.exec('SELECT * FROM scans ORDER BY at DESC LIMIT 90').toArray().map(r=>({at:r.at,report:JSON.parse(r.body)}));
      return reply({signedIn:true,sweeps:this.sweeps.history(),starter:!!auth.device,jobs:this.jobs(),scans,audits:this.sql.exec('SELECT id FROM audits ORDER BY id DESC').toArray().map(r=>r.id)});
    }
    if(action==='sweep'){
      const p=new URL(req.url).searchParams;
      const rows=this.sweeps.rows(p.get('id')||''),part=p.get('part');
      return reply(rows.filter(r=>part==='Portals'?r.extra:part==='UN directory'?/^\d{3}$/.test(r.id):part==='Other sources'?!r.extra&&!/^\d{3}$/.test(r.id):true));
    }
    if(action==='portals')return reply(this.get('portalIndex')||[]);
    if(action==='countries')return reply(this.get('countryIndex')||null);
    if(action==='directory')return reply(this.get('directory'));
    if(action==='audit')return reply(JSON.parse(this.sql.exec('SELECT body FROM audits WHERE id=?',new URL(req.url).searchParams.get('id')||'').toArray()[0]?.body||'[]'));
    if(action==='audit-import'){
      const rows=b.rows;
      check(Array.isArray(rows)&&rows.length===441,'Expected all 441 directory records.');
      const directory=this.get('directory');
      const statuses=['Checked — opportunities found','Checked — nothing suitable','Login required','Inaccessible','Archived or inactive','Unchecked'];
      rows.sort((a,c)=>String(a.id).localeCompare(c.id));
      for(const [i,r] of rows.entries()){
        const valid=['id','url','agency','office','role'].every(k=>r[k]===directory[i][k]);
        const s=statuses.indexOf(r.status);
        check(valid&&s>=0&&Array.isArray(r.notices)&&r.notices.every(u=>validUrl(u))&&!!r.notices.length===(s===0),'Check audit row '+(i+1)+'.');
        check(s===5||r.evidence?.trim(),'Missing evidence for '+r.id);
        check(s===5&&!r.checked_at||(/(Z|[+-]\d\d:\d\d)$/.test(r.checked_at)&&Date.parse(r.checked_at)<=Date.now()),'Check the timestamp for '+r.id);
      }
      const id=new Date().toISOString();
      this.sql.exec('INSERT INTO audits VALUES (?,?)',id,JSON.stringify(rows));
      return reply({id});
    }
    if(action==='scan'){
      const last=this.sql.exec('SELECT at FROM scans ORDER BY at DESC LIMIT 1').toArray()[0];
      check(!last||Date.now()-Date.parse(last.at)>60000,'Please wait a minute between scans.',429);
      const sweep=await this.sweeps.begin();
      return reply({...await this.scan(),sweep});
    }
    if(action==='shelf'){
      check(typeof b.aside==='boolean'&&Array.isArray(b.rows)&&b.rows.length>0&&b.rows.length<=1000,'Select between 1 and 1,000 leads.');
      return reply(this.store.transactionSync(()=>{
        const byId=new Map(this.jobs().map(j=>[j.id,j]));
        const now=new Date().toISOString();
        const changed=[];
        for(const item of b.rows){
          const old=byId.get(item?.id);
          check(old&&old.rev===item.rev&&!!old.shelved!==b.aside,'The selection changed. Refresh and try again.',409);
          byId.delete(old.id);
          const stored={...old,shelved:b.aside?vila():'',rev:old.rev+1,updated:now};
          this.save(stored);
          changed.push({id:stored.id,rev:stored.rev,shelved:stored.shelved,updated:now});
        }
        return {changed};
      }));
    }
    if(action==='planning'){
      check(Array.isArray(b.rows)&&b.rows.length<=600,'Invalid list.');
      return reply(this.store.transactionSync(()=>{
        const jobs=new Map(this.jobs().map(j=>[j.id,j]));
        let updated=0;
        for(const r of b.rows){
          const old=jobs.get(r.id);
          if(!old||old.rev!==r.rev)continue;
          jobs.delete(r.id);
          const data={...old};
          let changed=false;
          for(const k of ['bid','fee','effort','basis','dueNote','window','due']){
            if(!old[k]&&r[k]&&!(k==='due'&&old.dueNote||k==='dueNote'&&old.due)){
              data[k]=r[k];changed=true;
            }
          }
          if(changed){this.save(clean(data,old));updated++}
        }
        return {updated};
      }));
    }
    if(action==='import')return reply(this.store.transactionSync(()=>this.ingest(b.jobs)));
    if(action==='save'||action==='delete'){
      const old=b.job?.id?JSON.parse(this.sql.exec('SELECT body FROM jobs WHERE id=?',b.job.id).toArray()[0]?.body||'null'):null;
      check(!b.job?.id||(old&&old.rev===b.job.rev),'This lead changed on another device. Refresh and try again.',409);
      if(action==='delete'){
        check(old,'Missing job.');
        this.sql.exec('DELETE FROM jobs WHERE id=?',old.id);
        return reply({ok:true});
      }
      const job=clean(b.job,old);
      check(!marketplace(job),'Marketplace listings are excluded. Use the buyer’s tender notice.');
      const unique=keys(job);
      check(!this.jobs().some(j=>j.id!==job.id&&keys(j).some(k=>unique.includes(k))),'That opportunity already exists.',409);
      this.save(job);
      return reply({job});
    }
    return reply({error:'Unknown request.'},404);
  }
  hasSession(key){return this.sql.exec('SELECT 1 FROM sessions WHERE k=? AND expires>?',key,Date.now()).toArray().length>0}
  requireSession(key){check(this.hasSession(key),'Please sign in again.',401)}
}
