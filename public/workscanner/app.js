import {paint} from './chart.js';
const app=document.querySelector('#app'),modal=document.querySelector('#sheet'),toast=document.querySelector('#toast');
const $=s=>document.querySelector(s);
const html=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(id,size=19)=>`<svg aria-hidden="true" width="${size}" height="${size}" class="icon"><use href="/workscanner/icons.svg#${id}"/></svg>`;
const logo=`<span class="brand"><img alt="" src="/workscanner/mark.svg">Workscanner</span>`;
const studio=`<div class="studio"><img alt="" src="/assets/kliawota-logo.webp">Kliawota Disaen</div>`;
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
let state={},directory=[],auditRows=[],auditId='',tab=0,q='',scope='New',kind='',sort='Newest',date='',filterFit='',visible=24,sourceView='Daily feeds',status='',range='All time',timer,selectedId='',loginError='',actionBusy=false;
function message(text){
  clearTimeout(timer);toast.textContent=text;toast.hidden=false;
  timer=setTimeout(()=>toast.hidden=true,3500);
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
function signOutLocal(){state={};directory=[];auditRows=[];auditId='';modal.close();modal.innerHTML='';toast.hidden=true;reset(0)}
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
  app.innerHTML=`<main class="login"><section class="sea"><canvas aria-hidden="true"></canvas>${logo}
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
  tab=t;q=kind=date=status=filterFit='';scope=tab===0?'New':'All';sort=tab===1?'Deadline':'Newest';visible=24;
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
}
function hero(title,line){
  return `<div class="banner"><canvas aria-hidden="true"></canvas><div><button class="cap" data-do="agenda" aria-label="Upcoming deadlines and follow-ups">${icon('CalendarDays',16)} ${when(today(),{weekday:'long',day:'numeric',month:'long'})} ${icon('ChevronRight',14)}</button><h1>${title}</h1><p>${line}</p></div></div>`;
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
function card(j){
  const due=dueText(j);
  return `<article class="card" data-id="${j.id}">
   <button class="open" data-do="detail">${badgeIcon(j)}<span class="desc">
   <span class="buyer">${html(j.buyer)}</span><strong>${html(j.title)}</strong>
   <span class="bits"><span>${html(j.category)}</span>${j.region?`<span>${html(j.region)}</span>`:''}${j.fee?`<span class="price">${html(j.fee)}</span>`:''}</span>
   ${j.stage==='Pursuing'&&j.next?`<span class="next">${html(j.next)}</span>`:''}
   </span><span class="aside">${badge(j)}${due?`<span class="due ${!sent(j)&&j.due<=offset(3)||j.follow&&j.follow<=today()?'urgent':''}">${icon('Clock3',14)}${html(due)}</span>`:''}</span></button>
   ${j.stage==='New'?ib('pursue','Pursue '+html(j.buyer),'Bookmark','save'):ib('detail','Open '+html(j.buyer),'ChevronRight','save arrow')}
  </article>`;
}
function agenda(full=false){
  const jobs=state.jobs;
  const list=jobs.filter(j=>['New','Pursuing'].includes(j.stage)&&j.due&&j.due+'T'+(j.time||'23:59')>=now().slice(0,16)||j.stage==='Submitted'&&j.follow)
    .map(j=>({...j,day:sent(j)?j.follow:j.due})).sort((a,b)=>a.day.localeCompare(b.day)||(a.time||'24').localeCompare(b.time||'24')).slice(0,full?undefined:5);
  const last=state.scans[0];
  return `<aside><section class="panel agenda"><h3>${icon('CalendarClock',20)} Coming up</h3>
    ${list.map(j=>`<button class="event" data-id="${j.id}" data-do="detail"><span class="cal ${j.day<=today()?'hot':''}"><b>${Number(j.day.slice(-2))}</b>${when(j.day,{month:'short'})}</span><span><strong>${html(j.buyer)}</strong><small>${sent(j)?'Follow up · ':j.time?j.time+' Vila · ':''}${html(j.title)}</small></span>${icon('ChevronRight',16)}</button>`).join('')||'<p>No upcoming dates.</p>'}
    </section><section class="panel run"><h3>${icon('Radar',20)} Feed activity</h3>${last?`<p>Last run ${stamp(last.at)} · Port Vila</p>${last.report.map(r=>`<div><span>${html(r.name)}</span><b class="${r.error?'urgent':''}">${r.error?'Unavailable':r.added+' new'}</b></div>`).join('')}`:'<p>The first feed scan is pending.</p>'}
    ${button('sources','View sources','ArrowRight','textlink')}</section></aside>`;
}
function work(root){
  const jobs=state.jobs;const newToday=jobs.filter(j=>j.found===today()).length;
  const submitted=jobs.filter(sent);
  const follow=jobs.filter(j=>j.stage==='Submitted'&&j.follow&&j.follow<=today()).length;
  const titles=[`${newToday} new ${newToday===1?'lead':'leads'} today · ${jobs.filter(j=>j.stage==='New').length} to review`,`${jobs.filter(j=>j.stage==='Pursuing').length} active projects · Deadlines in Port Vila time`,`${submitted.length} pitches · ${new Set(submitted.map(j=>j.group||j.id)).size} submissions · ${follow} follow-ups due`];
  const scopes=[['New','All leads','Passed'],['All','Needs approval','Check fit'],['All','Awaiting','Follow up','Won','Lost']][tab];
  root.innerHTML=hero(tabs[tab],titles[tab])+`<div class="workspace"><section class="stack">
    <div class="tools"><label class="search">${icon('Search',19)}<input id="query" type="search" aria-label="Search opportunities" placeholder="Search jobs or buyers" value="${html(q)}"></label>${button('filters',`<span>Filters</span>${kind||date||filterFit||sort!==(tab===1?'Deadline':'Newest')?' •':''}`,'SlidersHorizontal','light','aria-label="Filters"')}${tab===0?ib('scan','Scan feeds now','RefreshCw','light'):''}</div>
    <div class="modes">${scopes.map(s=>button('scope',s,'',scope===s?'chosen':'',`data-scope="${s}"`)).join('')}${tab===0?button('agenda','Upcoming','CalendarClock','upcoming'):''}</div>
    <div id="results"></div></section>${agenda()}</div>`;
  results();paint(root);
}
function results(){
  let a=state.jobs.filter(j=>tab===0?(scope==='All leads'||j.stage===scope):tab===1?j.stage==='Pursuing'&&(scope==='All'||scope===j.fit):sent(j)&&(scope==='All'||j.stage===scope||scope==='Awaiting'&&j.stage==='Submitted'||scope==='Follow up'&&j.stage==='Submitted'&&j.follow));
  const key=tab===2?'sent':'found';
  const active=[kind,date&&short(date),filterFit].filter(Boolean);
  a=a.filter(j=>(!date||j[key]===date)&&(!kind||j.category===kind)&&(!filterFit||j.fit===filterFit)&&(!q||[j.title,j.buyer,j.notes,j.region,j.source,j.reference,j.next,j.category,j.fee].join(' ').toLowerCase().includes(q.toLowerCase())));
  const sorted=sort==='Deadline'||scope==='Follow up';
  const byDate=j=>(sent(j)?j.follow:j.due)||'9999-12-31';
  a.sort((a,b)=>sorted?byDate(a).localeCompare(byDate(b))||(a.time||'24').localeCompare(b.time||'24'):sort==='Buyer'?a.buyer.localeCompare(b.buyer):b[key].localeCompare(a[key])||byDate(a).localeCompare(byDate(b))||a.source.localeCompare(b.source,undefined,{numeric:true}));
  let prev='',out='';
  for(const j of a.slice(0,visible)){
    const k=sorted?byDate(j):sort==='Buyer'?'name':j[key];
    if(k!==prev){
      if(prev)out+='</div>';
      const label=k==='name'?'A–Z':k==='9999-12-31'?'No date set':`${dayText(k)}${k===today()||k===offset(-1)?' · '+short(k):''}`;
      out+=`<div class="group"><h2>${label}<span>${a.filter(x=>(sorted?byDate(x):sort==='Buyer'?'name':x[key])===k).length}</span></h2>`;
      prev=k;
    }
    out+=card(j);
  }
  $('#results').innerHTML=(active.length?button('clear',active.map(html).join(' · '),'X','clear'):'')+
    (out?out+'</div>':note(q||active.length?'No matches':'Nothing here yet',q||active.length?'Try another search or clear the filters.':'Add a lead or update an opportunity’s status.'))+
    (a.length>visible?button('more',`Show more · ${a.length-visible} remaining`,'ChevronDown','light more'):'');
}
function stats(root){
  const cutoff=range==='All time'?'':offset(range==='7 days'?-6:-29);
  const jobs=state.jobs;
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
    <div class="charts"><section class="panel span"><h3>New leads by day</h3><p>Last ${days.length} days · Port Vila</p>
    <div class="hist">${byDay.map((n,i)=>`<button title="${short(days[i])} · ${n} leads" data-do="day" data-date="${days[i]}"><b>${n}</b><i style="height:${Math.max(2,100*n/max)}px"></i><span>${days[i].slice(-2)}</span></button>`).join('')}</div></section>
    <section class="panel"><h3>Submission outcomes</h3><p>${pitches.length} pitches across ${new Set(pitches.map(j=>j.buyer)).size} buyers</p>
    ${bars([['Awaiting outcome',pitches.length-decided],['Won',wins],['Lost',decided-wins]],pitches.length)}
    <p>Win rate uses decided pitches. One email or form can carry multiple pitches.</p></section>
    <section class="panel"><h3>Work by category</h3><p>Based on discovery date</p>
    ${bars(kinds.map(k=>[k,discovered.filter(j=>j.category===k).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]),discovered.length)}</section></div>`;
}
function sources(root){
  const feeds=sourceView==='Daily feeds',last=state.scans[0];
  root.innerHTML=`<div class="heading"><h1>Sources</h1>${feeds?button('scan','Scan now','RefreshCw','primary'):button('audit-upload','Add audit','Upload','primary')}</div>
  <div class="modes">${['Daily feeds','UN directory'].map(s=>button('srcview',s,'',sourceView===s?'chosen':'',`data-scope="${s}"`)).join('')}</div>`+
  (feeds?`<div class="charts"><section class="panel"><h3>Daily feeds</h3><p>Runs at 8 am in Port Vila. Creative listings from the past seven days enter Daily scan for review. Remote roles must be listed as worldwide.</p>
    ${last?last.report.map(r=>`<div class="feed">${link(r.url,r.name)}<small>${r.error?html(r.error):`${r.checked} listings read · ${r.added} new · ${r.duplicates} repeats`}</small></div>`).join(''):'<p>No runs yet.</p>'}
    </section><section class="panel"><h3>Scan history</h3><div class="logs">${state.scans.map(s=>`<div><span>${stamp(s.at)}</span><small>${s.report.filter(r=>!r.error).length}/3 feeds · ${s.report.reduce((n,r)=>n+(r.added||0),0)} new</small></div>`).join('')||'<p>No runs yet.</p>'}</div></section>
    <section class="panel span"><h3>Other scans</h3><p>Add results from the Pacific Jobs Scan, retainer research and ranked shortlists as JSON. Matching records keep their current status and notes.</p>${button('import','Import leads','Upload')}</section></div>`:
    `<section class="panel dir"><h3>UN tender directory</h3><p>441 sources · Separate from daily feeds. Import a checks.jsonl file from a dated sweep to view coverage.</p>
    ${state.audits.length?`<label>Audit imported<select id="audits">${state.audits.map(id=>`<option value="${id}" ${auditId===id?'selected':''}>${stamp(id)} Vila</option>`).join('')}</select></label>`:''}
    <div class="tools"><label class="search">${icon('Search')}<input type="search" placeholder="Search buyer or country" aria-label="Search directory" value="${html(q)}" id="dirquery"></label>
    <select aria-label="Coverage status" id="coverage"><option value="">All statuses</option>${opt(['Checked — opportunities found','Checked — nothing suitable','Login required','Inaccessible','Archived or inactive','Unchecked'],status)}</select></div>
    <div id="directory">Loading directory…</div></section>`);
  if(!feeds)loadSources().catch(showError);
}
async function loadSources(){
  if(!directory.length)directory=await api('directory');
  auditId=auditId||state.audits[0]||'';
  auditRows=auditId?await api('audit?id='+encodeURIComponent(auditId)):[];
  listSources();
}
function listSources(){
  if(!$('#directory'))return;
  const rows=directory.map((r,i)=>({status:'Unchecked',...r,...auditRows[i]}));
  const filtered=rows.filter(r=>(!status||r.status===status)&&[r.id,r.agency,r.office,r.name,r.role].join(' ').toLowerCase().includes(q.toLowerCase()));
  $('#directory').innerHTML=`<p>${rows.filter(r=>r.status.startsWith('Checked')).length} reviewed · ${rows.filter(r=>r.status==='Unchecked').length} unchecked · Showing ${filtered.length}</p>`+
    filtered.slice(0,visible).map(r=>`<details><summary><span>${html(r.id)} · ${html(r.agency)} — ${html(r.office)}</span><small>${html(r.status)}</small></summary><div>${link(r.url,r.name)}<p>${html(r.role)} · ${html(r.note)}</p>
      ${r.evidence?`<p>${r.checked_at?stamp(r.checked_at):''} ${html(r.evidence)}</p>`:''}${(r.notices||[]).map((s,i)=>link(s,'Notice '+(i+1))).join(' ')}</div></details>`).join('')+(filtered.length>visible?button('dir-more','Show more','ChevronDown','light more'):'');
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
    <label>Sort by<select name="sort">${opt(['Newest','Deadline','Buyer'],sort)}</select></label>
    <div class="formfoot">${button('clear','Reset')}<button class="primary">Apply filters</button></div></form>`);
}
function job(){return state.jobs.find(j=>j.id===selectedId)}
function detail(j){
  selectedId=j.id;
  sheet(j.stage,`<div class="detail" data-id="${j.id}"><div class="line">${badgeIcon(j)}<div><span class="buyer">${html(j.buyer)}</span><small>${html([j.category,j.region].filter(Boolean).join(' · '))}</small></div>${ib('edit','Edit lead','Pencil','light')}</div>
  <h2>${html(j.title)}</h2><div class="line">${badge(j)}<span class="due">${html(dueText(j))}</span></div>
  ${j.next?`<section class="focus"><h4>Next step</h4><p>${html(j.next)}</p></section>`:''}
  <dl>${[['Fee or budget',j.fee],['Review',j.fit],['Reference',j.reference],['Discovered',short(j.found)],['Deadline',j.due?short(j.due)+(j.time?' · '+j.time+' Vila':''):''],['Sent',short(j.sent)],['Follow up',short(j.follow)],['Source',j.source]].map(([k,v])=>v?`<dt>${k}</dt><dd>${html(v)}</dd>`:'').join('')}</dl>
  ${j.notes?`<h4>Notes</h4><p>${html(j.notes)}</p>`:''}
  <div class="line refs">${link(j.url,j.url.startsWith('mailto:')?'Email route':j.source==='We Work Remotely'?'We Work Remotely':'View brief')}${link(j.receipt,'Submission record')}</div>
  ${j.history.length>1?`<details><summary>Activity</summary>${j.history.map(x=>`<p>${short(x.date)} · ${html(x.stage)}</p>`).join('')}</details>`:''}
  <div class="formfoot">
   ${j.stage==='New'||j.stage==='Pursuing'?button('pass','Pass','','light')+ (j.stage==='New'?button('pursue','Pursue','Bookmark','primary'):button('submit','Record submission','Send','primary')):j.stage==='Submitted'?button('lost','Mark lost')+button('won','Mark won','Trophy','primary'):button('reopen',j.stage==='Passed'?'Return to scan':'Back to submitted','Undo2')}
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
    ${field('Buyer','buyer','Organisation or client','text','required maxlength="220"')}${field('Opportunity','title','Project or role','text','required maxlength="400"')}
    ${text('Next step','next',2)}${field('Fee or budget','fee','Include currency and whether confirmed')}
    <div class="pair">${field('Deadline','due','','date')}${field('Time in Vila','time','','time')}</div>
    <div class="pair">${select('Review','fit',fits)}${field('Region','region','e.g. Vanuatu')}</div>
    ${text('Notes','notes',4)}${field('Brief or email link','url','https:// or mailto:','url')}
    ${field('Source','source','Manual')}${field('Buyer reference','reference','Tender ID, if known')}
    ${field('Discovered on','found','','date',`max="${today()}" required`)}
    ${j.id?button('delete','Delete lead','Trash2','danger'):''}
    <div class="formfoot">${button('close','Cancel')}<button class="primary">${stage?'Record submission':j.id?'Save changes':'Add lead'}</button></div></form>`);
  const form=$('#edit');
  form.elements.found.value||=today();
  form.elements.sent.value||=today();
}
function upload(audit=false){
  sheet(audit?'Import UN audit':'Import leads',`<form id="${audit?'audit':'import'}"><p>${audit?'Select checks.jsonl from a dated sweep. Each upload is kept separately.':'Select a JSON array of opportunities. Each needs a buyer and title. Duplicates are skipped and existing notes are kept.'}</p>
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
  message(`Saved · ${result.job.stage}`);
}
async function handleAction(el){
  const action=el.dataset.do;
  const id=el.closest('[data-id]')?.dataset.id;
  if(id)selectedId=id;
  const j=state.signedIn&&job();
  switch(action){
    case 'reveal':{const input=el.previousElementSibling,on=input.type==='password';input.type=on?'text':'password';el.innerHTML=icon(on?'EyeOff':'Eye');el.setAttribute('aria-label',on?'Hide password':'Show password');el.title=el.getAttribute('aria-label');break}
    case 'home':go(0);break;
    case 'nav':go(Number(el.dataset.tab));break;
    case 'day':reset(0);date=el.dataset.date;scope='All leads';render();window.scrollTo(0,0);break;
    case 'settings':settings();break;
    case 'agenda':sheet('Deadlines & follow-ups',agenda(true));break;
    case 'filters':filters();break;
    case 'scope':scope=el.dataset.scope;visible=24;render();break;
    case 'srcview':sourceView=el.dataset.scope;status=q='';visible=24;render();break;
    case 'sources':sourceView='Daily feeds';go(4);break;
    case 'clear':date=kind=q=filterFit='';sort=tab===1?'Deadline':'Newest';modal.close();render();break;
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
      el.classList.add('spin');message('Checking three feeds…');
      const s=await api('scan',{});
      await refresh();
      const failed=s.report.filter(r=>r.error).length;
      message(`${s.report.reduce((a,r)=>a+(r.added||0),0)} new · ${3-failed}/3 feeds checked`);break;
    }
    case 'password':sheet('Change password',`<form id="password"><p>Use at least 10 characters. Other devices will be signed out.</p>${passInput('Current password','password')}${passInput('New password','next','new-password')}${passInput('Confirm new password','confirm','new-password')}<button class="primary">Update password</button></form>`);break;
    case 'logout':await api('logout',{});signOutLocal();await refresh();break;
    case 'export':download('leads',JSON.stringify(state.jobs,null,2));break;
    case 'sample':download('example',JSON.stringify([{buyer:'Example studio',title:'Annual report',found:today(),source:'Pacific Jobs Scan',category:'Design',region:'Vanuatu',fit:'Check fit',stage:'New',due:'',time:'',fee:'',notes:'Confirm terms.',url:''}],null,2));break;
    case 'csv':{
      const keys=['buyer','title','category','stage','fit','region','fee','found','due','time','sent','follow','source','url','next','notes','receipt','reference','group'];
      const cell=v=>'"'+String(v||'').replace(/^\s*[=+\-@]/,"'$&").replaceAll('"','""')+'"';
      download('leads','\ufeff'+[keys.join(','),...state.jobs.map(j=>keys.map(k=>cell(j[k])).join(','))].join('\r\n'),'text/csv');break;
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
  if(f.id==='edit')await save(job(),data);
  if(f.id==='filters'){kind=data.kind;date=data.date;filterFit=data.fit;sort=data.sort;visible=24;modal.close();render()}
  if(f.id==='import'||f.id==='audit'){
    if(data.file.size>1900000)throw Error('Select a file smaller than 1.9 MB.');
    const raw=await data.file.text();
    if(f.id==='audit'){
      const rows=raw.trim().split(/\r?\n/).map(line=>JSON.parse(line));
      auditId=(await api('audit-import',{rows})).id;message('Audit imported');
    }else{
      const result=await api('import',{jobs:JSON.parse(raw)});message(`${result.added} added · ${result.duplicates} duplicates skipped`);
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
  if(el.id==='range'){range=el.value;render()}
  if(el.id==='coverage'){status=el.value;visible=24;listSources()}
  if(el.id==='audits'){auditId=el.value;loadSources().catch(showError)}
  if(el.name==='stage')$('#sentFields').hidden=!sent({stage:el.value});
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
      history.replaceState(null,'',location.pathname);
      try{await api('device',{key})}catch(e){loginError=e.message}
    }
    await refresh();
  }catch(e){loginError=e.message;login()}
}
boot();
