import {channelFor,families,originOf,sourceReport,tenderRoute,money} from './origins.js';
import {showPortals} from './portals.js';
import {showCountries} from './countries.js';
const app=document.querySelector('#app'),modal=document.querySelector('#sheet'),toast=document.querySelector('#toast');
const $=s=>document.querySelector(s);
const html=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(id,size=19)=>`<svg aria-hidden="true" width="${size}" height="${size}" class="icon"><use href="/workscanner/icons.svg#${id}"/></svg>`;
const logo=`<span class="brand"><img alt="" src="/workscanner/mark.svg">Workscanner</span>`;
const studio=`<div class="studio"><img alt="" src="/assets/kliawota-logo.webp">Kliawota Disaen</div>`;
// Decide before allocating any canvas or loading the terrain generator.
const lite=new URLSearchParams(location.search).get('lite')==='1';
const stillRadar='<img class="radar-still" alt="" decoding="async" src="/workscanner/radar-still.webp">';
function radar(){
  if(lite)return '';
  const desktop=window.matchMedia?.('(min-width: 951px) and (pointer: fine) and (hover: hover) and (prefers-reduced-motion: no-preference)');
  if(!desktop?.matches || navigator.userAgentData?.mobile || navigator.deviceMemory<=4)return stillRadar;
  return '<canvas aria-hidden="true"></canvas>';
}
async function paint(root){
  const canvas=root.querySelector('canvas');
  if(!canvas)return;
  // A missing or unsupported animation must never block sign-in or the job list.
  try{
    const chart=await import('./chart.js');
    if(canvas.isConnected)chart.paint(root);
  }catch{
    if(canvas.isConnected)canvas.outerHTML=stillRadar;
  }
}
const now=()=>new Date(Date.now()+39600000).toISOString();
const today=()=>now().slice(0,10);
const when=(s,options)=>s?new Date(s.slice(0,10)+'T12:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',...options}):'';
const stamp=s=>new Date(s).toLocaleString('en-GB',{timeZone:'Pacific/Efate',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const short=s=>when(s,{day:'numeric',month:'short',...(s?.slice(0,4)!==today().slice(0,4)?{year:'numeric'}:{})});
const dayText=s=>s===today()?'Today':s===offset(-1)?'Yesterday':short(s);
const offset=n=>new Date(Date.parse(today())+n*864e5).toISOString().slice(0,10);
const tabs=['Daily scan','Pursuing','Submitted','Stats','Sources'];
const tabIcons=['Radar','Bookmark','Send','ChartColumn','Globe2'];
const kinds=['Design','Editorial','Tender','Job','Proposal','Competition','Licensing','Retainer','Other'];
const glyphs=['PenTool','Newspaper','FileText','BriefcaseBusiness','Mail','Trophy','Palette','Handshake','Layers'];
const stages=['New','Pursuing','Submitted','Won','Lost','Passed'];
const fits=['Check fit','Ready','Needs approval','On hold','Excluded'];
const sent=j=>['Submitted','Won','Lost'].includes(j.stage);
const opt=(values,selected)=>values.map(x=>`<option ${selected===x?'selected':''} value="${html(x)}">${html(x)}</option>`).join('');
const stat=(val,lbl)=>`<div><b>${val}</b><span>${lbl}</span></div>`;
const button=(name,label,glyph='',cls='light',extra='')=>`<button type="button" data-do="${name}" class="${cls}" ${extra}>${glyph?icon(glyph):''}${label}</button>`;
const ib=(name,label,glyph,cls='bare')=>button(name,'',glyph,cls,`title="${label}" aria-label="${label}"`);
const link=(s,label)=>s&&/^(https?:\/\/|mailto:)/i.test(s)?`<a href="${html(s)}" target="_blank" rel="noopener noreferrer" class="textlink">${html(label)} ${icon('ArrowUpRight',16)}</a>`:'';
const note=(title,body='')=>`<div class="blank">${icon('Inbox',30)}<strong>${html(title)}</strong><p>${html(body)}</p></div>`;
let state={},directory=[],auditRows=[],auditId='',tab=0,q='',scope='New',kind='',sort='Newest',date='',filterFit='',visible=24,status='',range='All time',timer,selectedId='',loginError='',actionBusy=false;
const standardSorts=['Newest','Deadline','Buyer'];
const reviewSorts=['Newest','Best fit','Deadline','Least effort','Buyer','Category'];
const reviewing=()=>tab===0&&scope==='New';
const sortKey='workscanner.newOrder';
const tenderKey='workscanner.tendersOnly';
let tendersOnly=false;
let reviewSort='Newest';
try{
  tendersOnly=localStorage.getItem(tenderKey)==='yes';
  const saved=localStorage.getItem(sortKey);
  if(reviewSorts.includes(saved))reviewSort=saved;
}catch{}
sort=reviewSort;
function setSort(value){
  sort=value;visible=24;
  if(reviewing()){
    reviewSort=value;
    try{localStorage.setItem(sortKey,value)}catch{}
  }
}
function message(text,undo){
  clearTimeout(timer);toast.textContent=text;toast.hidden=false;
  if(undo){
    const btn=document.createElement('button');
    btn.type='button';btn.textContent='Undo';
    btn.addEventListener('click',()=>run(btn,undo));
    toast.append(btn);
  }
  timer=setTimeout(()=>{toast.hidden=true;toast.replaceChildren()},undo?8000:3500);
}
function showError(e){
  const el=modal.open?modal.querySelector('[role=alert]'):app.querySelector('[role=alert]');
  if(el){el.textContent=e.message;el.hidden=false;el.scrollIntoView({block:'nearest'})}
  else message(e.message);
}
async function api(path,body){
  const res=await fetch('/workscanner/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
  let json;
  try{json=await res.json()}catch{throw Error('Could not load the workspace. Please retry.')}
  if(!res.ok){
    if(res.status===401&&state.signedIn&&path!=='password'){signOutLocal();login()}
    throw Error(json.error||'Request failed.');
  }
  return json;
}
function signOutLocal(){state={};sourceRows=[];visibleAside=[];clearTimeout(pollId);sweepRows=[];sweepKey='';loadingSweep='';sweepView='By group';directory=[];auditRows=[];auditId='';modal.close();modal.innerHTML='';toast.hidden=true;toast.replaceChildren();reset(0)}
async function refresh(){
  const data=await api('state');
  if(!data.signedIn)signOutLocal();
  state=data;
  if(state.signedIn)render();else login();
}
function passInput(label,name,auto='current-password'){
  return `<label>${label}<span class="pass"><input type="password" name="${name}" autocomplete="${auto}" maxlength="256" ${auto==='new-password'?'minlength="10"':''} required>${ib('reveal','Show password','Eye')}</span></label>`;
}
function login(){
  app.innerHTML=`<main class="login"><section class="sea">${radar()}${logo}
  <div class="coords"><span>${icon('MapPin',15)} PORT VILA, VU</span><span>17°44′ S &nbsp; 168°19′ E</span></div></section>
  <section class="entry"><form id="login">${studio}<h1>Sign in</h1>
  ${state.needsLink?'<div class="notice">Open your private starter link on this device to use the initial password.</div>':''}
  <label>Username<input name="username" autocomplete="username" placeholder="Username" autocapitalize="none" spellcheck="false" required></label>
  ${passInput('Password','password')}
  <p role="alert" ${loginError?'':'hidden'}>${html(loginError)}</p>
  <button class="primary enter">Sign in ${icon('ArrowRight')}</button>
  <div class="secure">${icon('LockKeyhole',14)} Private workspace</div></form></section></main>`;
  paint(app);loginError='';
}
function reset(t){
  tab=t;q=kind=date=status=coverageGroup=filterFit='';scope=tab===0?'New':'All';sort=tab===0?reviewSort:tab===1?'Deadline':'Newest';visible=24;
}
function go(t){reset(t);modal.close();render();window.scrollTo(0,0)}
function render(){
  if(!state.signedIn)return login();
  app.innerHTML=`<header><div class="top">
    <button data-do="home" class="home" aria-label="Daily scan home">${logo}</button>
    <nav aria-label="Workspace">${tabs.map((label,i)=>`<button data-do="nav" data-tab="${i}" ${tab===i?'aria-current="page"':''}>${icon(tabIcons[i],19)}<span>${label}</span></button>`).join('')}</nav>
    <div class="actions">${ib('settings','Settings','Settings')}${button('add','<span>Add lead</span>','Plus','primary add','aria-label="Add lead"')}</div>
  </div></header><main class="main"></main>`;
  const root=$('.main');
  if(tab<3)work(root);
  if(tab===3)stats(root);
  if(tab===4)sources(root);
  poll();
}
function hero(title,line){
  return `<div class="banner">${radar()}<div><button class="cap" data-do="agenda" aria-label="Upcoming deadlines and follow-ups">${icon('CalendarDays',16)} ${when(today(),{weekday:'long',day:'numeric',month:'long'})} ${icon('ChevronRight',14)}</button><h1>${title}</h1><p>${line}</p>${tab<2?button('priorities','View priorities '+icon('ArrowRight',15),'ChartColumn','rankLink'):''}</div></div>`;
}
function badge(j){
  const text=j.stage==='New'||j.stage==='Pursuing'?j.fit:j.stage;
  return `<span class="tag c${['Ready','Won'].includes(text)?1:['Check fit','Needs approval'].includes(text)?2:['Submitted'].includes(text)?3:4}">${html(text)}</span>`;
}
function dueText(j){
  if(sent(j))return j.follow?'Follow up '+dayText(j.follow):'Sent '+short(j.sent);
  if(!j.due)return '';
  const late=(j.due+'T'+(j.time||'23:59'))<now().slice(0,16);
  return (late?'Closed ':j.due===today()?'Due today':'Due ')+(j.due!==today()||late?short(j.due):'')+(j.time?' · '+j.time:'');
}
function badgeIcon(j){const n=kinds.indexOf(j.category);return `<span class="cat cat${n}">${icon(glyphs[n],22)}</span>`}
function plan(j){
 const type=j.category,job=type==='Job',prize=type==='Competition',proposal=type==='Proposal',editorial=type==='Editorial';
 const fee=j.fee||'',terms=j.notes||'';
 const pay=/(?:US\$|AU\$|NZ\$|C\$|A\$|USD|GBP|VT|VUV|CAD|EUR|JPY|AUD|NZD|\$|€|£|¥)\s?\d[\d,.]*(?:\s?[–-]\s?(?:US\$|USD|\$|€|£)?\s?[\d,.]+)?(?:\+)?(?:\s?(?:\/word|\/hour|\/day|per word|per hour|per day|per asset|per visual asset|per 1,000 words|monthly|\/h\b))?/gi;
 const amounts=(fee.match(pay)||[]).map(v=>v.replace(/[.,]+$/,''));
 const proposed=amounts.find(x=>/^\s*(?:proposed|estimated|quote)/i.test(fee.slice(fee.indexOf(x)+x.length)));
 let value=j.bid||proposed||amounts[0]||'';
 let label=j.bid||proposed?'Est. bid':prize?'Prize':job?'Pay':/report|histor/i.test(fee)?'Reported rate':/\bcap\b/i.test(fee)?'Fee cap':sent(j)&&j.source==='Sent mail'?'Quote':/royalt/i.test(fee)?'Fee + royalties':'Fee';
 if(!value&&fee&&fee.length<=35)value=fee;
 if(!value){label=job?'Pay':prize?'Prize':'Est. bid';value='Unknown'}
 if(value==='Unknown'&&type==='Retainer'){label='Target';value='VT 30,000/wk'}
 const budget=/^(?:US\$|USD)\s*([\d,.]+)$/i.exec(value);
 let effort=j.effort,windowText=j.window,basis=j.basis||'';
 if(!effort&&!job&&!basis){
    if(type==='Design'&&!sent(j)&&/graphic commission|illustrat|illustrated|visual asset|cover art|editorial art/i.test(terms+' '+j.title)){effort='1–2 days';basis='Studio estimate for one editorial visual, including sketch, one revision and delivery.'}
    else
   if(prize&&/logo/i.test(j.title)){effort='1–2 days';basis='Studio estimate for one logo concept, refinement and final files. No prize is guaranteed.'}
   else if(proposal&&!sent(j)&&/mat|repeat|puzzle|cards?|illustration|guide|notebook|cover|planner|sheet|border|map|foldout|tea towel|pack|sticker|rug|insert|print|activity|companion|bandana|kit|wallcovering/i.test(j.title)){
     effort=/booklet|guide|map|illustration|pack|planner|puzzle|landscape/i.test(j.title)?'2–3 days':'1–2 days';
     basis='Studio planning range for one proposed visual direction, one revision and production. Confirm scope with the buyer.';
   }else if(editorial&&/essay|article|feature|review|reporting|commentary|criticism|writing|editorial/i.test(j.title+' '+terms)&&(!sent(j)||/essay|article|feature|review/i.test(j.title))){
     effort=/reporting|reported|investigat/i.test(terms)?'2–3 days':'1–2 days';
     basis='Initial studio estimate for research, writing and one edit. Confirm word count, interviews and image permissions.';
   }else if(budget&&+budget[1].replaceAll(',','')>=200){
     const dollars=+budget[1].replaceAll(',','');
     const low=Math.max(.25,Math.floor(dollars/150/8*4)/4),high=Math.floor(dollars/70/8*4)/4;
     if(high>0){effort=`${low}–${high} days`;basis='Budget capacity at USD 70–150 per hour, using eight-hour days. Actual workload still needs scoping.'}
   }
 }
 if(!windowText){
   if(/full[- ]time/i.test(terms))windowText='Full-time';
   else if(/part[- ]time/i.test(terms))windowText='Part-time';
   else if(type==='Retainer')windowText='Weekly target';
   else if(!sent(j)&&/^[12]–[23] days$/.test(effort||'')){
      windowText=effort==='1–2 days'?'Est. 3–4 weekdays':'Est. 4–5 weekdays';
      basis+=' Planning window allows two extra weekdays for feedback after commissioning.';
    }
 }
 const rolling=/\brolling\b/i.test(terms+' '+j.dueNote);
 const deadline=j.due?short(j.due)+(j.time?' · '+j.time:''):j.dueNote||(rolling?'Rolling':proposal?'Open pitch':'Unknown');
 const timeLeft=j.due&&!sent(j)&&j.stage!=='Passed'?Math.round((Date.parse(j.due)-Date.parse(today()))/864e5):null;
 const urgent=timeLeft!==null&&timeLeft<=3;
 const late=urgent&&j.due+'T'+(j.time||'23:59')<now().slice(0,16);
 return {label,value,effort:effort||(job?'Not applicable':'Unknown'),basis,windowText:windowText||'Unknown',deadline,urgent,daysLabel:job?'Workdays':basis.startsWith('Budget capacity')?'Days in budget':effort?'Est. workdays':'Workdays',dueLabel:late?'Closed':timeLeft===0?'Due today':timeLeft===1?'Due tomorrow':'Due date'};
}
function metrics(j){
 const x=plan(j);
 return `<span class="metrics">${[[x.dueLabel,x.deadline,x.urgent?'urgent':''],[x.label,x.value,'money'],[x.daysLabel,x.effort,''],['Time frame',x.windowText,'']].map(([label,v,style])=>`<span><small>${html(label)}</small><b class="${v==='Unknown'?'unknown':style}">${html(v)}</b></span>`).join('')}</span>`;
}
let visibleAside=[];
const activeJobs=()=>state.jobs.filter(j=>!j.shelved);
const destination=j=>sent(j)?'Submitted':j.stage==='Pursuing'?'Pursuing':j.stage==='Passed'?'Passed':'Daily scan';
function shelfHeading(a,filtered){
  visibleAside=a.map(({id,rev})=>({id,rev}));
  return `<div class="shelfIntro"><div><b>${a.length} set aside</b><small>Reactivate to return to the original stage.</small></div>
    ${a.length>1&&a.length<=1000?button('restore-list',filtered?'Reactivate matches':'Reactivate all','','light'):''}</div>`;
}
function confirmReturn(){
  const n=visibleAside.length;
  const selection=new Set(visibleAside.map(row=>row.id));
  const items=state.jobs.filter(j=>selection.has(j.id));
  const groups=[...new Set(items.map(destination))].map(key=>`${items.filter(j=>destination(j)===key).length} to ${key}`);
  sheet('Reactivate '+n+' items?',`<p>${groups.join(' · ')}</p><p>This includes all ${n} matching records. Dates, notes and submission details will stay intact.</p>
  <div class="formfoot">${button('close','Cancel')}${button('restore-confirm','Reactivate '+n,'Undo2','primary')}</div>`);
}
async function moveAside(rows,aside){
  const {changed}=await api('shelf',{rows,aside});
  const changes=new Map(changed.map(c=>[c.id,c]));
  state.jobs=state.jobs.map(j=>changes.has(j.id)?{...j,...changes.get(j.id)}:j);
  const item=state.jobs.find(j=>changes.has(j.id));
  modal.close();
  render();
  message(aside?'Saved in Daily scan → Set aside':rows.length===1?'Returned to '+destination(item):rows.length+' items reactivated');
}
// Earlier supplier calls were tagged by discipline. Recognize documented EOIs
// without recategorizing those records or changing a user's review decisions.
function card(j){
  const due=sent(j)?dueText(j):'';
  const decide=!j.shelved&&j.stage==='New';
  const route=decide?tenderRoute(j):'';
  return `<article class="card${j.shelved?' parked':decide?' reviewCard':''}" data-id="${j.id}">
   <button class="open" data-do="detail">${badgeIcon(j)}<span class="desc">
   <span class="buyer">${html(j.buyer)}</span><strong>${html(j.title)}</strong>
   <span class="bits"><span>${html(route||j.category)}</span>${j.region?`<span>${html(j.region)}</span>`:''}</span>
   ${route&&j.selection?`<span class="next">${html(j.selection)}</span>`:''}
   ${j.stage==='Pursuing'&&j.next?`<span class="next">${html(j.next)}</span>`:''}
   </span><span class="aside">${badge(j)}${due?`<span class="due ${j.follow&&j.follow<=today()?'urgent':''}">${icon('Clock3',14)}${html(due)}</span>`:''}</span>${metrics(j)}</button>
   ${j.shelved?`<div class="parkActions"><small>${html(j.stage)} · Set aside ${short(j.shelved)}</small>${button('restore','<span>Reactivate</span>','Undo2','light')}</div>`:decide?`<div class="reviewActions" role="group" aria-label="Review ${html(j.title)}">
     ${button('pass','<span>Pass</span>','X','light',`aria-label="Pass on ${html(j.title)}"`)}
     ${button('pursue','<span>Pursue</span>','Bookmark','light',`aria-label="Pursue ${html(j.title)}"`)}
   </div>`:ib('detail','Open '+html(j.buyer),'ChevronRight','save arrow')}
  </article>`;
}
function agenda(full=false){
  const jobs=activeJobs();
  const list=jobs.filter(j=>['New','Pursuing'].includes(j.stage)&&j.due&&j.due+'T'+(j.time||'23:59')>=now().slice(0,16)||j.stage==='Submitted'&&j.follow)
    .map(j=>({...j,day:sent(j)?j.follow:j.due})).sort((a,b)=>a.day.localeCompare(b.day)||(a.time||'24').localeCompare(b.time||'24')).slice(0,full?undefined:5);
  const last=state.scans[0];
  return `<aside><section class="panel agenda"><h3>${icon('CalendarClock',20)} Coming up</h3>
    ${list.map(j=>`<button class="event" data-id="${j.id}" data-do="detail"><span class="cal ${j.day<=today()?'hot':''}"><b>${Number(j.day.slice(-2))}</b>${when(j.day,{month:'short'})}</span><span><strong>${html(j.buyer)}</strong><small>${sent(j)?'Follow up · ':j.time?j.time+' Vila · ':''}${html(j.title)}</small></span>${icon('ChevronRight',16)}</button>`).join('')||'<p>No upcoming dates.</p>'}
    </section><section class="panel run"><h3>${icon('Radar',20)} Feed activity</h3>${last?`<p>Last run ${stamp(last.at)} · Port Vila</p>${last.report.map(r=>`<div><span>${html(r.name)}</span><b class="${r.error?'urgent':''}">${r.error?'Unavailable':r.candidates!=null?r.candidates+' flagged':r.added+' new'}</b></div>`).join('')}`:'<p>The first feed scan is pending.</p>'}
    ${button('sources','View sources','ArrowRight','textlink')}</section></aside>`;
}
function work(root){
  const jobs=activeJobs();const newToday=jobs.filter(j=>j.found===today()).length;
  const submitted=jobs.filter(sent);
  const follow=jobs.filter(j=>j.stage==='Submitted'&&j.follow&&j.follow<=today()).length;
  const titles=[`${newToday} new ${newToday===1?'lead':'leads'} today · ${jobs.filter(j=>j.stage==='New').length} to review`,`${jobs.filter(j=>j.stage==='Pursuing').length} active projects · Deadlines in Port Vila time`,`${submitted.length} pitches · ${new Set(submitted.map(j=>j.group||j.id)).size} submissions · ${follow} follow-ups due`];
  const parked=state.jobs.length-jobs.length;
  const scopes=[['New','All leads','Passed','Set aside'],['All','Needs approval','Check fit'],['All','Awaiting','Follow up','Won','Lost']][tab];
  root.innerHTML=hero(tabs[tab],titles[tab])+`<div class="workspace"><section class="stack">
    <div class="tools"><label class="search">${icon('Search',19)}<input id="query" type="search" aria-label="Search opportunities" placeholder="${scope==='Set aside'?'Search set aside':'Search leads'}" value="${html(q)}"></label>${button('filters',`<span>Filters</span>${kind||date||filterFit||!reviewing()&&sort!==(tab===1?'Deadline':'Newest')?' •':''}`,'SlidersHorizontal','light','aria-label="Filters"')}${tab===0?ib('scan','Scan all sources now','RefreshCw','light'):''}</div>
    <div class="modes ${tab===0?'dailyModes':''}">${scopes.map(s=>button('scope',s==='Set aside'?`Set aside <b>${parked}</b>`:s,s==='Set aside'?'Archive':'',scope===s?'chosen':'',`data-scope="${s}" aria-pressed="${scope===s}"`)).join('')}${tab===0?button('agenda','Upcoming','CalendarClock','upcoming','aria-label="Upcoming deadlines"'):''}</div>
    ${tab===0&&scope!=='Set aside'?progress():''}<div id="results"></div></section>${agenda()}</div>`;
  results();paint(root);
}
// Compare the upper end of an explicit workday range. Application time and
// weekly commitments aren't comparable to the effort for a whole project.
function workdays(j){
  const t=(j.effort||'').trim();
  if(/to apply|per week|\/week|weekly|full[- ]time|part[- ]time|days? in budget/i.test(t))return Infinity;
  const m=/^(?:est\.?\s*|≤\s*)?(\d+(?:\.\d+)?)\s*(?:(?:[–—-]|to)\s*(\d+(?:\.\d+)?)\s*)?(?:work\s*)?days?\b/i.exec(t);
  return m?Number(m[2]||m[1]):Infinity;
}
// Only compare like-for-like USD project budgets with the studio's hourly range.
// Never treat a bid estimate, salary, prize or unknown currency as a client budget.
function budgetFit(j,days){
  if(!Number.isFinite(days)||days<=0||j.category==='Job'||/per |\/|weekly|monthly|annually|each|salary/i.test(j.effort+' '+j.fee))return 0;
  const m=/^(?:USD\s*|US\$\s*|\$(?=[\d, .–—-]+USD\b))([\d,]+)(?:\s*[–—-]\s*\$?([\d,]+))?(?:\s*USD)?$/i.exec(j.fee.trim());
  if(!m)return 0;
  const hourly=Number((m[2]||m[1]).replaceAll(',',''))/(8*days);
  return hourly>=150?12:hourly>=70?8:hourly<70?-10:0;
}
// Inbox ordering only. The three chart ratings stay independent.
function bestFit(j,at){
  if(j.due&&j.due+'T'+(j.time||'23:59')<at)return -200;
  if(j.fit==='Excluded'||j.fit==='On hold')return -100;
  const text=j.title+' '+j.region;
  const local=/\b(?:vanuatu|port vila|efate)\b/i.test(text);
  const pacific=/\b(?:pacific|fiji|samoa|tonga|solomon islands|papua new guinea|kiribati|tuvalu|nauru|palau|micronesia|marshall islands|cook islands|niue|new caledonia)\b/i.test(text);
  const design=j.category==='Design'||/\b(?:illustrat|infograph|graphic|brand|design|layout|typeset|logo|packaging|visual identity|publication|brochure|annual report|toolkit|cover art|poster|typograph)/i.test(j.title);
  const speculative=['Competition','Proposal'].includes(j.category)||/prize only|unpaid|no guaranteed (?:fee|pay)/i.test(j.fee);
  const budget=/\d/.test(j.fee)&&!/unconfirmed|unknown|proposed|estimated|entry fee|undisclosed/i.test(j.fee);
  const days=workdays(j);
  const route=tenderRoute(j);
  return (route==='Supplier pool'?42:route?90:0)+(design?24:0)+(local?22:pacific?14:0)+(j.url?6:0)
    +(j.fit==='Ready'?20:j.fit==='Needs approval'?-6:0)
    +(speculative?-30:budget?18+budgetFit(j,days):0)+(days<=1?10:days<=3?7:days<=5?4:0);
}
function reviewHeader(count){
  return `<div class="reviewOrder">
    ${button('tenders',`<span>Tenders only</span><b>${count}</b>`,tendersOnly?'Check':'FileText','tenderToggle',`aria-pressed="${tendersOnly}"`)}
    <label>${icon('ArrowDownUp',16)}<span>Sort by</span>
    <select id="newSort" aria-label="Sort new opportunities by">${opt(reviewSorts,sort)}</select></label></div>
    ${sort==='Best fit'?'<p class="orderHint">Favors open project tenders, design work and Pacific briefs. Supplier pools offer no guaranteed work.</p>':''}`;
}
function results(){
  const viewingAside=tab===0&&scope==='Set aside';
  let a=viewingAside?state.jobs.filter(j=>j.shelved):activeJobs().filter(j=>tab===0?(scope==='All leads'||j.stage===scope):tab===1?j.stage==='Pursuing'&&(scope==='All'||scope===j.fit):sent(j)&&(scope==='All'||j.stage===scope||scope==='Awaiting'&&j.stage==='Submitted'||scope==='Follow up'&&j.stage==='Submitted'&&j.follow));
  const key=tab===2?'sent':'found';
  const active=[kind,date&&short(date),filterFit].filter(Boolean);
  a=a.filter(j=>(!date||j[key]===date)&&(!kind||j.category===kind)&&(!filterFit||j.fit===filterFit)&&(!q||[j.title,j.buyer,j.notes,j.region,j.source,j.discovery,j.channel,j.reference,j.next,j.selection,j.eligibility,j.category,j.fee,j.stage].join(' ').toLowerCase().includes(q.toLowerCase())));
  const tenders=reviewing()?a.filter(tenderRoute):[];
  if(reviewing()&&tendersOnly)a=tenders;
  const order=scope==='Follow up'?'Deadline':sort;
  const byDate=j=>(sent(j)?j.follow:j.due)||'9999-12-31';
  const deadline=(a,b)=>byDate(a).localeCompare(byDate(b))||(a.time||'24').localeCompare(b.time||'24');
  const newest=(a,b)=>b[key].localeCompare(a[key])||deadline(a,b)||a.source.localeCompare(b.source,undefined,{numeric:true})||a.title.localeCompare(b.title);
  const at=now().slice(0,16);
  const scores=order==='Best fit'?new Map(a.map(j=>[j,bestFit(j,at)])):null;
  const compare={
    'Best fit':(a,b)=>scores.get(b)-scores.get(a)||deadline(a,b)||newest(a,b),
    'Least effort':(a,b)=>workdays(a)-workdays(b)||newest(a,b),
    Deadline:deadline,Buyer:(a,b)=>a.buyer.localeCompare(b.buyer),
    Category:(a,b)=>a.category.localeCompare(b.category)||newest(a,b),
    Newest:newest
  };
  a.sort(compare[order]);
  const group=j=>order==='Deadline'?byDate(j):order==='Newest'?j[key]:order==='Category'?j.category:
    order==='Buyer'?'A–Z':order==='Least effort'?(isFinite(workdays(j))?'Shortest first':'No estimate'):'Top picks';
  const counts=new Map();
  for(const j of a)counts.set(group(j),(counts.get(group(j))||0)+1);
  let prev='',out='';
  for(const j of a.slice(0,visible)){
    const k=group(j);
    if(k!==prev){
      if(prev)out+='</div>';
      const label=k==='9999-12-31'?'No date set':/^\d{4}-/.test(k)?`${dayText(k)}${k===today()||k===offset(-1)?' · '+short(k):''}`:k;
      const heading=`<h2>${html(label)}<span>${counts.get(k)}</span></h2>`;
      out+=`<div class="group">${heading}`;
      prev=k;
    }
    out+=card(j);
  }
  $('#results').innerHTML=(viewingAside?shelfHeading(a,!!(active.length||q)):'')+(active.length?button('clear',active.map(html).join(' · '),'X','clear'):'')+
    (reviewing()?reviewHeader(tenders.length):'')+
    (out?out+'</div>':reviewing()&&tendersOnly?note('No matching tenders','Clear your search or switch off Tenders only to see other leads.'):note(q||active.length?'No matches':viewingAside?'Nothing set aside':'Nothing here yet',q||active.length?'Try another search or clear the filters.':viewingAside?'Open a lead and tap Set aside to save it here.':'Add a lead or update an opportunity’s status.'))+
    (a.length>visible?button('more',`Show more · ${a.length-visible} remaining`,'ChevronDown','light more'):'');
}
const rankings=[
 {name:'Apply first',key:'applyScore',help:'Ready to pitch or apply. Favors a real brief, clear terms, a working route and a near deadline.'},
 {name:'Investigate',key:'researchScore',help:'A quick check could unlock the job. Time pressure, missing terms and unresolved eligibility raise priority.'},
 {name:'Wildcards',key:'wildScore',help:'Speculative and unusual work. Favors original concepts, licensing potential, Pacific connections and small initial commitments.'}
];
let rankIndex=0,rankLimit=5;
function rankItem(j,i){
  if(!['New','Pursuing'].includes(j.stage)||['Excluded','On hold'].includes(j.fit)||j.due&&j.due+'T'+(j.time||'23:59')<now().slice(0,16))return;
  const x=plan(j),ready=j.fit==='Ready',prospect=['Retainer','Proposal'].includes(j.category);
  const text=[j.title,j.region,j.notes].join(' ');
  const regional=/\b(?:pacific|vanuatu|vila|fiji|samoa|melanesia|efate|tonga|solomon islands)\b/i.test(text);
  const visual=/illustrat|identity|design|layout|graphic|visual|logo|packaging|typograph/i.test(text)||j.category==='Design';
  const days=j.due?(Date.parse(j.due)-Date.parse(today()))/864e5:Infinity;
  const urgent=days<=3?20-days:days<=10?16-Math.floor(days/2):days<=30?9:0;
  const prior=Number(/^(?:Ranked list|4 Dec batch) #(\d+)/.exec(j.source)?.[1]);
  const shortlist=prior>0&&prior<=100?Math.ceil((101-prior)/14):0;
  const whenDue=days===0?'Due today':days===1?'Due tomorrow':'Due '+short(j.due);
  const known=x.value!=='Unknown'&&/\d/.test(x.value);
  const terms=known&&x.label!=='Reported rate'&&x.label!=='Est. bid'&&x.label!=='Target'&&!/proposed|unconfirmed|to agree|undisclosed/i.test(j.fee);
  const quick=/^(?:≤\s*)?(?:0\.\d+|1)(?:\s*days?\b|–2 days)/.test(x.effort)&&!x.basis.startsWith('Budget capacity');
  const route=!!j.url;
  const creative=['Competition','Licensing','Proposal'].includes(j.category);
  const approval=j.fit==='Needs approval';
  let score=0,reasons=[];
  if(i===0){
    if(!ready||prospect)return;
    const fixed=/^(?:USD|US\$)\s?([\d,]+)(?:\s*–[\d,]+)?(?: per (?:visual )?asset)?$/i.exec(x.value);
    const value=fixed?Number(fixed[1].replaceAll(',','')):0;
    const size=value>=1200?7:value>=800?5:value>=500?3:0;
    score=19+size+shortlist+urgent+(terms?20:known?9:0)+(route?10:0)+(j.stage==='Pursuing'?8:0)+(visual?7:0)+(regional?6:0)+(quick?5:0);
    reasons=[urgent&&whenDue,terms&&'Fee listed',x.label==='Est. bid'&&'Bid estimated',size>0&&x.value,shortlist>=6&&'High on shortlist',regional&&'Pacific brief',visual&&'Visual work',quick&&'Short assignment',route&&'Pitch route listed','Ready'];
  }else if(i===1){
    if(ready&&terms&&route&&!prospect&&!/confirm|verify|check\b/i.test(j.next))return;
    score=12+urgent+(!ready?22:0)+(known?9:0)+(!terms?10:0)+(!route?7:0)+(j.stage==='Pursuing'?12:0)+(regional?8:0)+(visual?6:0)+(prospect?-12:6);
    reasons=[urgent&&whenDue,approval?'Needs approval':!ready&&!prospect&&'Check eligibility',prospect&&'Confirm buyer interest',!terms&&'Verify fee',!route&&'Find submission route',j.next||'Review terms'];
  }else{
    if(!(creative||prospect||/unusual|royalt|puzzle|textile|board game|mahjong|remix|print edition|artist call|open call|zine|speculative/i.test(text)))return;
    const license=j.category==='Licensing'||/royalt|licens/i.test(text);
    const distinctive=/puzzle|mahjong|remix|textile|board game|print edition|zine|illustrat|map\b|collage|tile set|foldout/i.test(j.title);
    score=20+(license?20:0)+(distinctive?16:0)+(regional?15:0)+(quick?10:0)+(creative?9:0)+(route?5:0)+(known?5:0)+(j.category==='Retainer'?12:0);
    reasons=[license&&'Licensing potential',distinctive&&'Unusual format',regional&&'Pacific connection',j.category==='Retainer'&&'Recurring work',j.category==='Competition'&&'Prize opportunity',quick&&'Small scope',prospect&&'Speculative pitch',j.category];
  }
  const custom=j[rankings[i].key];
  const manual=custom!=null&&custom!=='';
  return {j,score:manual?Number(custom):Math.min(100,score),manual,days,reason:reasons.filter(Boolean).slice(0,2).join(' · ')};
}
function priorityChart(){
  const r=rankings[rankIndex];
  const list=activeJobs().map(j=>rankItem(j,rankIndex)).filter(Boolean)
    .sort((a,b)=>b.score-a.score||a.days-b.days||b.j.found.localeCompare(a.j.found)||a.j.buyer.localeCompare(b.j.buyer));
  return `<section id="priorities" class="panel priority rank${rankIndex}" aria-label="Opportunity priorities">
    <div class="line"><h3>Priorities</h3><small>Open leads · ${list.length}</small></div>
    <div class="rankTabs" role="group" aria-label="Priority chart">${rankings.map((v,i)=>button('ranking',v.name,'','',`data-index="${i}" aria-pressed="${rankIndex===i}"`)).join('')}</div>
    <p>${r.help}</p>
    ${list.slice(0,rankLimit).map(({j,score,reason,manual})=>`<div class="rankRow" data-id="${j.id}">
       <button type="button" class="rankLead" data-do="detail"><b>${html(j.buyer)}</b><span>${html(j.title)}</span><i aria-hidden="true"><em style="width:${score}%"></em></i><small>${html(reason)}</small></button>
       <button type="button" data-do="rate" aria-label="Edit ${r.name} rating for ${html(j.buyer)}, ${score} out of 100"><b>${score}</b><small>${manual?'Yours':'/ 100'}</small></button></div>`).join('')||note('No open leads here','Check the review status, deadline and category of your leads.')}
    ${list.length>rankLimit?button('rank-more','Show more','ChevronDown','textlink'):''}
    <p class="hint">Tap a score to change it. Scores are for planning only.</p></section>`;
}
function rate(j){
  const r=rankings[rankIndex],v=rankItem(j,rankIndex);
  sheet(r.name,`<form id="rate"><strong>${html(j.buyer)}</strong><p>${html(j.title)}</p>
   <label>Priority out of 100<input name="score" type="number" inputmode="numeric" min="0" max="100" step="1" value="${v.score}" required></label>
   <p>${html(v.reason)}. Higher scores appear first in this chart.</p>
   <div class="formfoot">${button('auto-score','Use automatic')}<button class="primary">Save rating</button></div></form>`);
}
function showRanks(){
  $('#priorities').outerHTML=priorityChart();
  $('#priorities').scrollIntoView({block:'start'});
}
let leaderboardMode='Source',scopePerformance='Tenders',sourceSort='Worthwhile',sourceLimit=6,sourceRows=[];
const sourceCash=r=>[...r.amounts].sort(([a],[b])=>a.localeCompare(b)).map(([c,v])=>c+' '+(v/100).toLocaleString('en-US',{maximumFractionDigits:2})).join(' · ');
function performancePanel(){
  const cutoff=range==='All time'?'':offset(range==='7 days'?-6:-29);
  const familiesMode=leaderboardMode==='Group';
  sourceRows=sourceReport(activeJobs(),cutoff,familiesMode,scopePerformance==='Tenders');
  const key=r=>({'Worthwhile':r.qualified,'Bids':r.bids,'Wins':r.won,'Found':r.leads.length})[sourceSort];
  sourceRows.sort((a,b)=>key(b)-key(a)||b.won-a.won||b.bids-a.bids||b.qualified-a.qualified||b.leads.length-a.leads.length||a.name.localeCompare(b.name));
  const count=sourceRows.reduce((n,r)=>n+r.leads.length,0);
  const maximum=Math.max(1,...sourceRows.map(key));
  const row=(r,i)=>{
    const n=r.won+r.lost;
    const cash=sourceCash(r);
    return `<button class="originRow" type="button" data-do="origin-list" data-index="${i}" ${!r.leads.length?'disabled':''}>
      <span class="originName">${html(r.name)}${r.inferred?'<small title="Includes source inferred from a link"> *</small>':''}<i><em style="width:${key(r)/maximum*100}%"></em></i></span>
      <span>${r.leads.length}</span><strong>${r.qualified}</strong><span>${r.bids}</span><span>${r.won}</span><span>${n?Math.round(100*r.won/n)+'%':'—'}</span>
      ${cash||r.missing?'<small class="cash">'+(cash?'Received '+html(cash):'')+(r.missing?(cash?' · ':'')+r.missing+' win'+(r.missing>1?'s':'')+' without revenue recorded':'')+'</small>':''}
    </button>`;
  };
  return `<section id="performance" class="panel performance">
    <div class="originTop"><h3>Source performance</h3><select id="performanceScope" aria-label="Include opportunities">${opt(['Tenders','All leads'],scopePerformance)}</select></div>
    <div class="originTools"><div class="modes">${['Source','Group'].map(v=>button('origin-mode',v,'',v===leaderboardMode?'chosen':'',`data-mode="${v}" aria-pressed="${v===leaderboardMode}"`)).join('')}</div>
    <label>Rank by <select id="originSort">${opt(['Worthwhile','Bids','Wins','Found'],sourceSort)}</select></label></div>
    <div class="originHead"><span>${leaderboardMode}</span><span>Found</span><span>Worthwhile</span><span>Bids</span><span>Wins</span><span>Win %</span></div>
    ${sourceRows.slice(0,sourceLimit).map(row).join('')}
    ${!count?'<p>No matching discoveries for this period.</p>':''}
    ${sourceRows.length>sourceLimit?button('origin-more','Show all '+sourceRows.length,'ChevronDown','textlink'):''}
    <p>By discovery date · ${range}. Worthwhile means Ready, pursuing or bid on. ${sourceRows.some(r=>r.inferred)?'* Includes a source inferred from the brief link.':''}</p>
    <details><summary>How results are counted</summary><p>Tap a row to see its opportunities. Tenders includes EOIs and supplier pools. Passed leads count only as found. Set-aside items stay out. Bids with a shared submission ID count once under the first discovery. Any win makes the bid a win. Win rate uses decided bids only.</p><p>Enter the original discovery source in Edit lead to correct a link-based estimate. Record actual payments on won jobs, once per payment. Amounts stay in their own currencies.</p></details>
  </section>`;
}
function refreshPerformance(){
  const panel=$('#performance');
  if(panel)panel.outerHTML=performancePanel();
}
function sourceDetails(row){
  if(!row)return;
  const amount=sourceCash(row);
  sheet(row.name,`<p>${row.qualified} worthwhile · ${row.bids} bids · ${row.won} won · ${row.lost} lost · ${row.bids-row.won-row.lost} pending</p>
    ${amount?'<p>Received '+html(amount)+'</p>':''}
    <div class="originJobs">${row.leads.slice().sort((a,b)=>b.found.localeCompare(a.found)).map(j=>{
      const o=originOf(j);
      return `<button type="button" data-do="detail" data-id="${html(j.id)}"><small>${html(j.buyer)} · ${html(j.stage)}${j.stage==='New'&&j.fit==='Ready'?' · Ready':''}</small><b>${html(j.title)}</b><small>${html(o.name)}${o.inferred?' · From link':''} · ${short(j.found)}${money(j)?' · '+html(money(j)):''}</small></button>`
    }).join('')}</div>`);
}
function stats(root){
  const cutoff=range==='All time'?'':offset(range==='7 days'?-6:-29);
  const jobs=activeJobs();
  const discovered=jobs.filter(j=>j.found>=cutoff);
  const pitches=jobs.filter(j=>sent(j)&&j.sent>=cutoff);
  const wins=pitches.filter(j=>j.stage==='Won').length,decided=pitches.filter(j=>j.stage!=='Submitted').length;
  const deliveries=new Set(pitches.map(j=>j.group||j.id)).size;
  const bars=(pairs,total)=>pairs.map(([title,n])=>`<div class="bar"><div><span>${html(title)}</span><b>${n}</b></div><i><em style="width:${100*n/Math.max(1,total)}%"></em></i></div>`).join('');
  const start=range==='7 days'?-6:-13;
  const days=Array.from({length:1-start},(_,i)=>offset(start+i));
  const byDay=days.map(day=>jobs.filter(j=>j.found===day).length);
  const max=Math.max(...byDay,1);
  root.innerHTML=`<div class="heading"><h1>Stats</h1><select id="range" aria-label="Stats period">${opt(['7 days','30 days','All time'],range)}</select></div>
    <div class="figures panel">${stat(discovered.length,'Leads surfaced')}${stat(pitches.length,'Pitches sent')}${stat(deliveries,'Submissions')}${stat(decided?Math.round(100*wins/decided)+'%':'—','Win rate')}</div>
    ${performancePanel()}${priorityChart()}<div class="charts"><section class="panel span"><h3>New leads by day</h3><p>Last ${days.length} days · Port Vila</p>
    <div class="hist">${byDay.map((n,i)=>`<button title="${short(days[i])} · ${n} leads" data-do="day" data-date="${days[i]}"><b>${n}</b><i style="height:${Math.max(2,100*n/max)}px"></i><span>${days[i].slice(-2)}</span></button>`).join('')}</div></section>
    <section class="panel"><h3>Submission outcomes</h3><p>${pitches.length} pitches across ${new Set(pitches.map(j=>j.buyer)).size} buyers</p>
    ${bars([['Awaiting outcome',pitches.length-decided],['Won',wins],['Lost',decided-wins]],pitches.length)}
    <p>Win rate uses decided pitches. One email or form can carry multiple pitches.</p></section>
    <section class="panel"><h3>Work by category</h3><p>Based on discovery date</p>
    ${bars(kinds.map(k=>[k,discovered.filter(j=>j.category===k).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]),discovered.length)}</section></div>`;
}
let sweepKey='',sweepRows=[],loadingSweep='',sweepView='By group',coverageGroup='',pollId;
const outcomes=['Checked — opportunities found','Checked — nothing suitable','Login required','Inaccessible','Archived or inactive','Unchecked'];
const flag=r=>r.status==='Unchecked'&&(r.sample?.length||r.hits?.length);
const isUN=r=>/^\d{3}$/.test(r.id);
const sumRun=r=>{
 if(!r?.finished)return r?`${r.processed} of ${r.total} pages processed`:'No full scan yet';
 const parts=[r.un,r.other,r.extended].filter(Boolean);
 const sum=f=>parts.reduce((n,p)=>n+f(p),0);
 return `${sum(p=>p.reviewed)} reviewed · ${sum(p=>p.barriers)} blocked · ${sum(p=>p.count[5])} unchecked`;
};
const running=()=>state.sweeps?.[0]&&!state.sweeps[0].finished;
function progress(){
 const r=state.sweeps?.[0];
 if(!r)return '';
 return `<button class="progress" data-do="coverage">${icon('ListChecks',18)}<span><b>${r.finished?'Source coverage':'Scanning'} · ${stamp(r.id)}</b><small>${sumRun(r)}</small></span>${icon('ChevronRight',17)}</button>`;
}
function poll(){
 clearTimeout(pollId);
 if(!running()||!state.signedIn)return;
 pollId=setTimeout(async()=>{
   if(document.hidden||modal.open||actionBusy||document.activeElement?.matches('input,select,textarea'))return poll();
   try{
     const current=await api('state');
     if(!current.signedIn)return refresh();
     if(state.sweeps[0]?.id===current.sweeps[0]?.id){
       state.sweeps=current.sweeps;
       if(tab===4&&sweepView!=='Feeds'&&(!sweepKey||sweepKey===current.sweeps[0].id))sources($('.main'));
       else if($('.progress'))$('.progress').outerHTML=progress();
     }else await refresh();
   }catch{}finally{poll()}
 },30000);
}
function sources(root){
 const last=state.scans[0],current=state.sweeps?.[0],feeds=sweepView==='Feeds';
 const keys=state.sweeps||[];
 if(!sweepKey&&keys.length)sweepKey=keys[0].id;
 const views=['By group','UN directory','Other sources','Portals','Feeds'];
 root.innerHTML=`<div class="heading"><h1>Sources</h1>${button('scan',running()?'Scanning…':'Scan now','RefreshCw','primary',running()?'disabled':'')}</div>
 <div class="countryDoors"><button type="button" data-do="countries" class="portalDoor">${icon('Globe2',23)}<span>Browse by country<small>English sources · 195 countries and 49 other markets</small></span>${icon('ArrowUpRight')}</button>
 <button type="button" data-do="portals" class="portalDoor">${icon('Globe2',23)}<span>Browse portal index<small>1,870 portals · Government, NGOs, cities and specialist boards</small></span>${icon('ArrowUpRight')}</button></div>
 <section class="panel scanInfo">
 <h3>${icon('Radar',21)} Daily scan · 8 am Vila</h3>
 <p>4,474 entries and 3 feeds. The queue rotates across source groups. Possible matches need review before entering the job list.</p>
 ${current?`<strong>${current.finished?'Latest run':'In progress'} · ${stamp(current.id)}</strong><small>${sumRun(current)} · ${current.processed&&current.finished?current.processed:current.total} entries · feeds separate</small>`:''}
 ${button('performance','Source performance','ChartColumn','textlink')}</section>
 <div class="modes sourceTabs">${views.map(s=>button('srcview',s,'',s===sweepView?'chosen':'',`data-scope="${s}"`)).join('')}</div>`+
 (feeds?`<div class="charts"><section class="panel"><h3>Job feeds</h3><p>Feeds flag possible tenders for review. Only a verified buyer notice with a deadline, selection process and eligibility check can enter the inbox automatically.</p>
 ${last?last.report.map(r=>`<div class="feed">${link(r.url,r.name)}<small>${r.error?html(r.error):`${r.checked} listings read · ${r.candidates!=null?r.candidates+' possible tenders':r.added+' new · '+r.duplicates+' repeats'}`}</small></div>`).join(''):'<p>No runs yet.</p>'}
 </section><section class="panel"><h3>Feed history</h3><div class="logs">${state.scans.map(s=>`<div><span>${stamp(s.at)}</span><small>${s.report.filter(r=>!r.error).length}/3 feeds · ${s.report.reduce((n,r)=>n+(r.added||0),0)} new</small></div>`).join('')||'<p>No runs yet.</p>'}</div></section>
 <section class="panel span"><h3>More research</h3><p>Import new leads from saved reports. Matching leads keep their status and notes.</p>${button('import','Import leads','Upload')}</section></div>`:
 `<section class="panel dir">
 <div class="reportTop"><h3>${sweepView==='UN directory'?'UN tender directory':sweepView==='By group'?'All source groups':sweepView==='Portals'?'Extended portals':'Pacific & creative sources'}</h3>
 ${button('report','Report','Download','light')}</div>
 <label>Scan date<select id="sweep">${keys.map(r=>`<option value="${r.id}" ${sweepKey===r.id?'selected':''}>${stamp(r.id)} Vila${r.finished?'':' · running'}</option>`).join('')}${sweepView==='UN directory'?state.audits.map(id=>`<option value="manual:${id}" ${sweepKey==='manual:'+id?'selected':''}>File · ${stamp(id)}</option>`).join(''):''}</select></label>
 <div id="summary"></div>
 <div class="tools"><label class="search">${icon('Search')}<input type="search" placeholder="Search sources or evidence" aria-label="Search directory" value="${html(q)}" id="dirquery"></label>
 <select aria-label="Coverage status" id="coverage"><option value="">All statuses</option>${opt(['Possible matches',...outcomes],status)}</select>
 <select aria-label="Source group" id="groups"><option value="">All groups</option></select></div>
 <div id="directory">Loading directory…</div>
 ${sweepView==='UN directory'?button('audit-upload','Import audit file','Upload','light more'):''}</section>`);
 if(!feeds)loadSources().catch(showError);
}
async function loadSources(){
  const ticket=loadingSweep=crypto.randomUUID();sweepRows=[];
  let rows=[];
  if(sweepKey.startsWith('manual:')||!sweepKey){
    const file=sweepKey.slice(7);
    if(!directory.length)directory=await api('directory');
    const checked=file?await api('audit?id='+encodeURIComponent(file)):[];
    rows=directory.map((r,i)=>({status:'Unchecked',...r,...checked[i]}));
  }else rows=await api('sweep?id='+encodeURIComponent(sweepKey)+'&part='+encodeURIComponent(sweepView));
  if(ticket!==loadingSweep||!$('#directory'))return;
  sweepRows=rows.filter(r=>sweepView==='By group'||(sweepView==='Portals'?r.extra:sweepView==='UN directory'?isUN(r):!isUN(r)&&!r.extra));
  if(sweepView==='By group')for(const r of sweepRows)r.section=channelFor(r);
  const groups=[...new Set(sweepRows.map(r=>r.section||r.office))].sort();
  if(!groups.includes(coverageGroup))coverageGroup='';
  $('#groups').innerHTML='<option value="">All groups</option>'+opt(groups,coverageGroup);
  const boards=sweepRows.filter(r=>['Notice board','Mixed calls'].includes(r.role));
  const reviewed=r=>r.status.startsWith('Checked');
  const counts=outcomes.map(o=>sweepRows.filter(r=>r.status===o).length);
  $('#summary').innerHTML=`<p>${sweepRows.filter(r=>r.checked_at).length} attempted out of ${sweepRows.length} · ${sweepRows.filter(reviewed).length} reviewed${boards.length?`<br>${boards.filter(reviewed).length} of ${boards.length} notice boards and mixed calls reviewed`:''}</p>
  <div class="counts">${['With matches','No fit','Login required','Inaccessible','Inactive','Unchecked'].map((s,i)=>button('bucket',`<b>${counts[i]}</b>${s}`,'',outcomes[i]===status?'picked':'',`data-scope="${outcomes[i]}"`)).join('')}</div>
  ${button('bucket',`${sweepRows.filter(flag).length} possible matches to review`,'Search','textlink',`data-scope="Possible matches"`)}`;
  if(sweepView==='By group'){
    $('#summary').innerHTML+='<details class="groupAudit" open><summary>Reviewed by group</summary>'+groups.map(g=>{
      const subset=sweepRows.filter(r=>r.section===g);
      const n=subset.filter(reviewed).length;
      return button('group-coverage',`<span>${html(g)}</span><b>${n} / ${subset.length}</b>`,'','',`data-group="${html(g)}"`);
    }).join('')+'</details>';
  }
  if(!sweepRows.length&&sweepView==='Portals')$('#summary').innerHTML='<p>This run predates the expanded daily queue.</p>';
  listSources();
}
function listSources(){
  if(!$('#directory'))return;
  const filtered=sweepRows.filter(r=>(!coverageGroup||coverageGroup===(r.section||r.office))&&(!status||(status==='Possible matches'?flag(r):r.status===status))&&[r.id,r.agency,r.office,r.name,r.role,r.evidence,...(r.hits||[]).map(h=>h.title)].join(' ').toLowerCase().includes(q.toLowerCase()));
  document.querySelectorAll('.counts button').forEach(el=>el.classList.toggle('picked',el.dataset.scope===status));
  $('#directory').innerHTML=`<p>Showing ${Math.min(visible,filtered.length)} of ${filtered.length} sources</p>`+
    filtered.slice(0,visible).map(r=>`<details><summary><span>${isUN(r)?html(r.id)+' · ':''}${html(r.agency)} — ${html(r.office)}</span><small>${html(r.status)}${flag(r)?' · Possible match':''}</small></summary><div>${link(r.url,r.name||r.agency)}<p>${html(r.role)}${r.note?' · '+html(r.note):''}</p>
      ${r.evidence?`<p>${r.checked_at?stamp(r.checked_at)+' · ':''}${html(r.evidence)}</p>`:''}
      ${(r.notices||[]).map((s,i)=>link(s,'Notice '+(i+1))).join(' ')}
      ${flag(r)?`<h4>Unverified text and links</h4>${(r.sample||[]).map(t=>`<p>${html(t)}</p>`).join('')}${(r.hits||[]).map(h=>`<p>${link(h.url,h.title)}</p>`).join('')}`:''}
      </div></details>`).join('')+(filtered.length>visible?button('dir-more','Show more','ChevronDown','light more'):'');
}
function report(){
 if(!sweepRows.length)return message('Wait for the sources to load.');
 const data=sweepRows.map(r=>Object.fromEntries(['id','agency','office','role','url','status','checked_at','evidence','notices'].map(k=>[k,r[k]])));
 const file=data.map(row=>JSON.stringify(row)).join('\n')+'\n';
 const a=document.createElement('a');a.download=(sweepView==='UN directory'?'UN-checks-':sweepView==='By group'?'all-sources-':sweepView==='Portals'?'portals-':'other-sources-')+sweepKey.replace(/[^0-9T-]/g,'')+'.jsonl';
 a.href=URL.createObjectURL(new Blob([file],{type:'application/x-ndjson'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function sheet(title,body){
  modal.innerHTML=`<div class="sheethead"><h2>${html(title)}</h2>${ib('close','Close','X')}</div><div class="sheetbody">${body}<p role="alert" hidden></p></div>`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;modal.querySelector('.sheetbody').scrollTop=0;
}
function settings(){
  sheet('Settings',`<div class="identity">${studio}<p>admin · Port Vila time</p></div>
    ${state.starter?'<p class="notice">You’re using the starter login. Changing your password disables the private link and signs out other devices.</p>':''}
    <div class="links">${button('password','Change password','KeyRound')}${button('import','Import scan results','Upload')}${button('export','Download all leads as JSON','Download')}${button('csv','Download spreadsheet CSV','FileDown')}${button('logout','Sign out','LogOut')}</div>`);
}
function filters(){
  sheet('Filters',`<form id="filters"><label>${tab===2?'Submitted':'Discovered'} on<input type="date" name="date" max="${today()}" value="${date}"></label>
    <label>Category<select name="kind"><option value="">All categories</option>${opt(kinds,kind)}</select></label>
    <label>Review<select name="fit"><option value="">All reviews</option>${opt(fits,filterFit)}</select></label>
    <label>Sort by<select name="sort">${opt(reviewing()?reviewSorts:standardSorts,sort)}</select></label>
    <div class="formfoot">${button('clear','Reset')}<button class="primary">Apply filters</button></div></form>`);
}
function job(){return state.jobs.find(j=>j.id===selectedId)}
function detail(j){
  selectedId=j.id;
  sheet(j.shelved?'Set aside · '+j.stage:j.stage,`<div class="detail" data-id="${j.id}"><div class="line">${badgeIcon(j)}<div><span class="buyer">${html(j.buyer)}</span><small>${html([j.category,j.region].filter(Boolean).join(' · '))}</small></div>${ib('edit','Edit lead','Pencil','light')}</div>
  <h2>${html(j.title)}</h2><div class="line">${badge(j)}<span class="due">${html(dueText(j))}</span></div>
  ${j.shelved?`<p class="notice">Set aside ${short(j.shelved)}. Reactivate to return to ${destination(j)}.</p>`:button('shelve','Set aside','Archive','asideLink')}
  ${j.next?`<section class="focus"><h4>Next step</h4><p>${html(j.next)}</p></section>`:''}
  ${j.selection?`<h4>How the buyer selects</h4><p>${html(j.selection)}</p>`:''}
  ${j.eligibility?`<h4>Can we compete?</h4><p>${html(j.eligibility)}</p>`:''}
  <div class="prelim">${metrics(j)}${plan(j).basis?`<p>${html(plan(j).basis)}</p>`:''}</div>
  <dl>${[['Fee or budget',j.fee],['Review',j.fit],['Reference',j.reference],['Discovered',short(j.found)],['Deadline',j.due?short(j.due)+(j.time?' · '+j.time+' Vila':''):''],['Sent',short(j.sent)],['Follow up',short(j.follow)],['Found via',originOf(j).name+(originOf(j).inferred?' · From link':'')],['Source group',originOf(j).family],['Report / source',j.source],['Received',money(j)]].map(([k,v])=>v?`<dt>${k}</dt><dd>${html(v)}</dd>`:'').join('')}</dl>
  ${j.stage==='Won'&&!money(j)?button('edit','Record revenue','Pencil','light'):''}
  ${j.notes?`<h4>Notes</h4><p>${html(j.notes)}</p>`:''}
  <div class="line refs">${link(j.url,j.url.startsWith('mailto:')?'Email route':j.source==='We Work Remotely'?'We Work Remotely':'View brief')}${link(j.receipt,'Submission record')}</div>
  ${j.history.length>1?`<details><summary>Activity</summary>${j.history.map(x=>`<p>${short(x.date)} · ${html(x.stage)}</p>`).join('')}</details>`:''}
  <div class="formfoot">
   ${j.shelved?button('restore','Reactivate','Undo2','primary'):j.stage==='New'||j.stage==='Pursuing'?button('pass','Pass','','light')+ (j.stage==='New'?button('pursue','Pursue','Bookmark','primary'):button('submit','Record submission','Send','primary')):j.stage==='Submitted'?button('lost','Mark lost')+button('won','Mark won','Trophy','primary'):button('reopen',j.stage==='Passed'?'Return to scan':'Back to submitted','Undo2')}
  </div></div>`);
}
function edit(j={},stage){
  selectedId=j.id||'';
  const current=stage||j.stage||'New';
  const field=(label,name,placeholder='',type='text',attrs='')=>`<label>${label}<input name="${name}" type="${type}" value="${html(j[name]??'')}" placeholder="${html(placeholder)}" ${attrs}></label>`;
  const select=(label,name,values,value=j[name])=>`<label>${label}<select name="${name}">${opt(values,value)}</select></label>`;
  const text=(label,name,rows)=>`<label>${label}<textarea name="${name}" rows="${rows}">${html(j[name])}</textarea></label>`;
  sheet(stage?'Record submission':j.id?'Edit lead':'Add lead',`<form id="edit">
    ${stage?`<strong>${html(j.buyer)} · ${html(j.title)}</strong><p>Records a submission you’ve already sent. No email or application will be sent.</p>`:''}
    <div class="pair">${select('Stage','stage',stages,current)}${select('Category','category',kinds)}</div>
    <div id="sentFields" ${sent({stage:current})?'':'hidden'}><div class="pair">${field('Submitted on','sent','','date',`max="${today()}"`)}${field('Follow up','follow','','date')}</div>
    ${field('Receipt or sent link','receipt','https://','url')}${field('Shared submission ID','group','Optional · for bundled pitches')}</div>
    <div id="revenueFields" ${current==='Won'?'':'hidden'}><div class="pair">${field('Revenue received','revenue','Actual amount','text','inputmode="decimal" maxlength="14"')}${field('Currency','currency','VUV, AUD, USD','text','maxlength="3" autocapitalize="characters"')}</div><p>Enter the total received for this job. Leave blank if unknown.</p></div>
    ${field('Buyer','buyer','Organisation or client','text','required maxlength="220"')}${field('Opportunity','title','Project or role','text','required maxlength="400"')}
    ${text('Next step','next',2)}${field('Fee or budget','fee','Published fee, proposed rate or sent quote')}
    ${field('Estimated bid','bid','e.g. USD 950')}
    <div class="pair">${field('Workdays','effort','e.g. 2–3 days')}${field('Time frame','window','e.g. 2 weeks')}</div>
    ${text('Estimate basis','basis',2)}${field('Timing if no exact deadline','dueNote','Rolling, approximate or open pitch')}
    <div class="pair">${field('Deadline','due','','date')}${field('Time in Vila','time','','time')}</div>
    <div class="pair">${select('Review','fit',fits)}${field('Region','region','e.g. Vanuatu')}</div>
    ${text('How the buyer selects','selection',2)}${text('Eligibility and competitive fit','eligibility',2)}
    ${text('Notes','notes',4)}${field('Brief or email link','url','https:// or mailto:','url')}
    ${field('Discovery source','discovery',j.id?originOf(j).name:'Portal or board that first surfaced the lead','text','maxlength="160"')}
    <label>Source group<select name="channel"><option value="">Auto · ${html(originOf({...j,channel:''}).family)}</option>${opt(families,j.channel)}</select></label>
    ${field('Report or source','source','Manual')}${field('Buyer reference','reference','Tender ID, if known')}
    ${field('Discovered on','found','','date',`max="${today()}" required`)}
    ${j.id?button('delete','Delete lead','Trash2','danger'):''}
    <div class="formfoot">${button('close','Cancel')}<button class="primary">${stage?'Record submission':j.id?'Save changes':'Add lead'}</button></div></form>`);
  const form=$('#edit');
  form.elements.found.value||=today();
  form.elements.sent.value||=today();
}
function upload(audit=false){
  sheet(audit?'Import UN audit':'Import leads',`<form id="${audit?'audit':'import'}"><p>${audit?'Select checks.jsonl from a dated sweep. Each upload is kept separately.':'Select a JSON array of opportunities. Each needs a buyer and title. Marketplace listings and duplicates are skipped and existing notes are kept.'}</p>
    <label>File<input type="file" name="file" accept="${audit?'.jsonl,.txt':'.json,application/json'}" required></label>
    ${audit?'':button('sample','Download example','Download')}
    <button class="primary">Import</button></form>`);
}
function download(name,content,type='application/json'){
  const a=document.createElement('a');a.download='workscanner-'+name+'-'+today()+(type==='text/csv'?'.csv':'.json');
  a.href=URL.createObjectURL(new Blob([content],{type}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
async function save(j,change){
  const result=await api('save',{job:{...j,...change}});
  if(j?.id)state.jobs=state.jobs.map(x=>x.id===j.id?result.job:x);
  else state.jobs.unshift(result.job);
  modal.close();render();
  if(change.stage==='Passed'&&['New','Pursuing'].includes(j?.stage)){
    message('Moved to Passed',()=>save(result.job,{stage:j.stage}));
  }else message(Object.keys(change).some(k=>k.endsWith('Score'))?'Rating saved':`Saved · ${result.job.stage}`);
}
async function handleAction(el){
  const action=el.dataset.do;
  const id=el.closest('[data-id]')?.dataset.id;
  if(id)selectedId=id;
  const j=state.signedIn&&job();
  switch(action){
    case 'reveal':{const input=el.previousElementSibling,on=input.type==='password';input.type=on?'text':'password';el.innerHTML=icon(on?'EyeOff':'Eye');el.setAttribute('aria-label',on?'Hide password':'Show password');el.title=el.getAttribute('aria-label');break}
    case 'origin-mode':leaderboardMode=el.dataset.mode;sourceLimit=leaderboardMode==='Group'?families.length:6;refreshPerformance();break;
    case 'origin-more':sourceLimit=Infinity;refreshPerformance();break;
    case 'origin-list':sourceDetails(sourceRows[Number(el.dataset.index)]);break;
    case 'performance':go(3);$('#performance').scrollIntoView({block:'start'});break;
    case 'home':go(0);break;
    case 'nav':go(Number(el.dataset.tab));break;
    case 'day':reset(0);date=el.dataset.date;scope='All leads';sort='Newest';render();window.scrollTo(0,0);break;
    case 'priorities':rankLimit=5;go(3);showRanks();break;
    case 'ranking':rankIndex=Number(el.dataset.index);rankLimit=5;showRanks();break;
    case 'rank-more':rankLimit+=10;$('#priorities').outerHTML=priorityChart();break;
    case 'rate':rate(j);break;
    case 'auto-score':await save(j,{[rankings[rankIndex].key]:''});showRanks();break;
    case 'settings':settings();break;
    case 'agenda':sheet('Deadlines & follow-ups',agenda(true));break;
    case 'filters':filters();break;
    case 'tenders':
      tendersOnly=!tendersOnly;
      try{localStorage.setItem(tenderKey,tendersOnly?'yes':'no')}catch{}
      visible=24;results();$('.tenderToggle').focus({preventScroll:true});break;
    case 'scope':{
      const next=el.dataset.scope;
      if((scope==='Set aside')!==(next==='Set aside')){q=date=filterFit=kind='';sort='Newest'}
      if(tab===0&&scope!==next){
        if(next==='New')sort=reviewSort;
        else if(scope==='New')sort='Newest';
      }
      scope=next;visible=24;render();break;
    }
    case 'shelve':case 'restore':await moveAside([{id:j.id,rev:j.rev}],action==='shelve');break;
    case 'restore-list':confirmReturn();break;
    case 'restore-confirm':await moveAside(visibleAside,false);break;
    case 'countries':{
      sheet('Browse by country','<div id="portalIndex" class="wc"><p>Loading country directory…</p></div>');
      const panel=$('#portalIndex');
      const data=await api('countries');
      if(panel.isConnected&&modal.open&&state.signedIn){
        if(!data?.rows?.length)panel.textContent='The directory is being updated. Please try again shortly.';
        else showCountries(panel,data);
      }
      break;
    }
    case 'portals':{
      sheet('Portal index','<div id="portalIndex"><p>Loading portals…</p></div>');
      const panel=$('#portalIndex');
      const rows=await api('portals');
      if(panel.isConnected&&modal.open&&state.signedIn){
        if(!rows.length)panel.textContent='Portal index is being prepared. Please try again later.';
        else showPortals(panel,rows);
      }
      break;
    }
    case 'srcview':sweepView=el.dataset.scope;if(sweepKey.startsWith('manual:'))sweepKey='';status=q=coverageGroup='';visible=24;render();break;
    case 'group-coverage':coverageGroup=el.dataset.group;$('#groups').value=coverageGroup;$('#coverage').value=status='';$('#dirquery').value=q='';visible=24;listSources();$('#groups').scrollIntoView({block:'center'});break;
    case 'coverage':sweepView='By group';sweepKey='';go(4);break;
    case 'bucket':status=status===el.dataset.scope?'':el.dataset.scope;$('#coverage').value=status;visible=24;listSources();break;
    case 'report':report();break;
    case 'sources':sweepView='Feeds';go(4);break;
    case 'clear':date=kind=q=filterFit='';if(!reviewing()||modal.open)setSort(tab===1?'Deadline':'Newest');modal.close();render();break;
    case 'more':visible+=30;results();break;
    case 'dir-more':visible+=40;listSources();break;
    case 'detail':detail(j);break;
    case 'close':modal.close();break;
    case 'add':edit();break;
    case 'edit':edit(j);break;
    case 'submit':edit(j,'Submitted');break;
    case 'won':case 'lost':case 'pass':case 'pursue':case 'reopen':{
      const stage={won:'Won',lost:'Lost',pass:'Passed',pursue:'Pursuing',reopen:j.stage==='Passed'?'New':'Submitted'}[action];
      await save(j,{stage});break;
    }
    case 'delete':sheet('Delete lead?',`<p>This removes ${html(j.title)} and its activity from the workspace.</p><div class="formfoot">${button('close','Cancel')}${button('confirm-delete','Delete permanently','Trash2','danger')}</div>`);break;
    case 'confirm-delete':await api('delete',{job:j});modal.close();await refresh();message('Lead deleted');break;
    case 'scan':{
      if(running()){sweepKey='';sweepView='By group';go(4);break}
      el.classList.add('spin');message('Starting full scan…');
      const s=await api('scan',{});sweepKey=s.sweep.id;
      await refresh();
      const failed=s.report.filter(r=>r.error).length;
      message(`${s.sweep.total} pages queued · ${3-failed}/3 feeds checked`);break;
    }
    case 'password':sheet('Change password',`<form id="password"><p>Use at least 10 characters. Other devices will be signed out.</p>${passInput('Current password','password')}${passInput('New password','next','new-password')}${passInput('Confirm new password','confirm','new-password')}<button class="primary">Update password</button></form>`);break;
    case 'logout':await api('logout',{});signOutLocal();await refresh();break;
    case 'export':download('leads',JSON.stringify(state.jobs,null,2));break;
    case 'sample':download('example',JSON.stringify([{buyer:'Example studio',title:'Annual report',found:today(),source:'Pacific Jobs Scan',discovery:'SPREP',channel:'SPREP',category:'Tender',selection:'Explain the selection process.',eligibility:'Record lead eligibility and comparable work.',region:'Vanuatu',fit:'Check fit',stage:'New',due:'',time:'',fee:'',notes:'Confirm terms.',url:''}],null,2));break;
    case 'csv':{
      const keys=['buyer','title','category','stage','shelved','fit','region','fee','bid','effort','window','basis','dueNote','found','due','time','sent','follow','source','discovery','channel','revenue','currency','url','next','selection','eligibility','notes','receipt','reference','group'];
      const cell=v=>'"'+String(v||'').replace(/^\s*[=+\-@]/,"'$&").replaceAll('"','""')+'"';
      download('leads','\ufeff'+[keys.join(','),...state.jobs.map(j=>keys.map(k=>cell(j[k]||({bid:plan(j).label==='Est. bid'?plan(j).value:'',effort:plan(j).effort,window:plan(j).windowText,basis:plan(j).basis,dueNote:j.due?'':plan(j).deadline})[k])).join(','))].join('\r\n'),'text/csv');break;
    }
    case 'import':upload();break;
    case 'audit-upload':upload(true);break;
  }
}
async function handleForm(f){
  const data=Object.fromEntries(new FormData(f));
  if(f.id==='login'){await api('login',data);await refresh()}
  if(f.id==='password'){
    if(data.next!==data.confirm)throw Error('The two new passwords don’t match.');
    await api('password',data);modal.close();await refresh();message('Password changed. Other devices are signed out.');
  }
  if(f.id==='rate'){await save(job(),{[rankings[rankIndex].key]:data.score});showRanks()}
  if(f.id==='edit')await save(job(),data);
  if(f.id==='filters'){kind=data.kind;date=data.date;filterFit=data.fit;setSort(data.sort);modal.close();render()}
  if(f.id==='import'||f.id==='audit'){
    if(data.file.size>1900000)throw Error('Select a file smaller than 1.9 MB.');
    const raw=await data.file.text();
    if(f.id==='audit'){
      const rows=raw.trim().split(/\r?\n/).map(line=>JSON.parse(line));
      auditId=(await api('audit-import',{rows})).id;sweepKey='manual:'+auditId;message('Audit imported');
    }else{
      const result=await api('import',{jobs:JSON.parse(raw)});message(`${result.added} added · ${result.duplicates} duplicates${result.skipped?.marketplace?' · '+result.skipped.marketplace+' marketplace listings excluded':''}`);
    }
    modal.close();await refresh();
  }
}
async function run(button,fn){
  if(actionBusy)return;
  actionBusy=true;
  if(button)button.disabled=true;
  try{await fn()}catch(e){showError(e)}finally{
    actionBusy=false;
    if(button){button.disabled=false;button.classList.remove('spin')}
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]');
  if(el)run(el,()=>handleAction(el));
  if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)modal.close();
});
document.addEventListener('submit',e=>{e.preventDefault();run(e.submitter,()=>handleForm(e.target))});
document.addEventListener('input',e=>{
  if(['query','dirquery'].includes(e.target.id)){
    q=e.target.value;visible=24;e.target.id==='query'?results():listSources();
  }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='newSort'){
    setSort(el.value);results();
    $('#newSort').focus({preventScroll:true});
  }
  if(el.id==='range'){range=el.value;render()}
  if(el.id==='performanceScope'){scopePerformance=el.value;refreshPerformance()}
  if(el.id==='originSort'){sourceSort=el.value;refreshPerformance()}
  if(el.id==='coverage'){status=el.value;visible=24;listSources()}
  if(el.id==='sweep'){sweepKey=el.value;coverageGroup=status=q='';visible=24;render()}
  if(el.id==='groups'){coverageGroup=el.value;visible=24;listSources()}
  if(el.name==='stage'){$('#sentFields').hidden=!sent({stage:el.value});$('#revenueFields').hidden=el.value!=='Won'}
  if(['url','discovery','source'].includes(el.name)&&el.form?.id==='edit'){
    const data=Object.fromEntries(new FormData(el.form));
    el.form.elements.channel.options[0].textContent='Auto · '+originOf({...data,channel:''}).family;
  }
});
modal.addEventListener('close',()=>{if(!modal.open)modal.innerHTML=''});
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#key='))boot()});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&state.signedIn&&!modal.open&&!actionBusy&&!$('input:focus'))refresh().catch(showError);
});
async function boot(){
  try{
    const key=new URLSearchParams(location.hash.slice(1)).get('key');
    if(key){
      history.replaceState(null,'',location.pathname+(lite?'?lite=1':''));
      try{await api('device',{key})}catch(e){loginError=e.message}
    }
    await refresh();
  }catch(e){loginError=e.message;login()}
}
boot();
