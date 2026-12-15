// One discovery channel per opportunity. The link to the buyer can be different.
export const families=['UNGM','World Bank','ADB','SPREP','UNDP','EU TED','Pacific institutions','Government & cities','Independent NGOs','Project units','Other UN','Other sources'];
const hostOf=s=>{try{return new URL(s).hostname.toLowerCase().replace(/^www\./,'')}catch{return ''}};
const named=[
 ['UNGM',/(^|\.)ungm\.org$/,/^(?:ungm|un global marketplace|united nations global marketplace)\b/i],
 ['World Bank',/(^|\.)(worldbank\.org|worldbankgroup\.org)$/, /^(?:world bank|worldbank|wbg)\b/i],
 ['ADB',/(^|\.)adb\.org$/, /^(?:asian development bank|adb)\b/i],
 ['SPREP',/(^|\.)sprep\.org$/, /^sprep\b/i],
 ['UNDP',/(^|\.)undp\.org$/, /^undp\b/i],
 ['EU TED',/^ted\.europa\.eu$/, /^(?:eu ted|ted(?: europa)?|tenders electronic daily)\b/i]
];
const pacific=/(^|\.)(spc\.int|forumsec\.org|pifs\.org|spto\.org|ffa\.int|usp\.ac\.fj|pipsopacific\.com|piango\.org|pacifictradeinvest\.com|msgsec\.info|paso\.aero|pnaoffice\.com)$/;
const un=/(^|\.)(un\.org|ilo\.org|unwomen\.org|unep\.org|unicef\.org|undp\.org|unfpa\.org|iom\.int|unops\.org|unhcr\.org|unesco\.org|fao\.org|who\.int|wfp\.org|unido\.org|partneragencies\.org)$/;
export function familyFor(host,r={}){
 const k=named.find(([,domain])=>domain.test(host));
 if(k)return k[0];
 if(pacific.test(host))return 'Pacific institutions';
 if(un.test(host)||/^\d{3}$/.test(r.id||'')||r.focus==='UN country offices')return 'Other UN';
 if(/\b(?:project (?:implementation|management|coordination) unit|PIU|PMU)\b/i.test(r.agency||''))return 'Project units';
 if(/\b(?:NGO|charity|humanitarian|nonprofit)\b/i.test(r.agency||''))return 'Independent NGOs';
 if(/(^|\.)(gov|gouv|go|gob|govt|lg|nic)(\.|$)/.test(host)||/^(G|C)\d{3,4}$/.test(r.id||'')||/public sector|diplomatic missions|local government/i.test(r.focus||''))return 'Government & cities';
 if(/^N\d{3,4}$/.test(r.id||'')||/nonprofits|NGOs & development|NGO & donor/i.test(r.focus||''))return 'Independent NGOs';
 if(/Pacific procurement/.test(r.office||''))return 'Pacific institutions';
 return 'Other sources';
}
export const channelFor=r=>familyFor(hostOf(r.url),r);
export function originOf(j){
 const specified=(j.discovery||'').trim();
 const raw=specified||(j.source||'').trim();
 const namedMatch=named.find(([,domain,re])=>re.test(raw)||domain.test(hostOf(raw)||raw.toLowerCase()));
 const host=hostOf(j.url);
 const byHost=named.find(([,domain])=>domain.test(host));
 const useLink=!specified&&!namedMatch&&!!host;
 const placeholder=/^(manual|application register|sent mail|.*(?:batch|scan|vetting|ranked list|workscanner|sync|import|review|saved report|sweep).*)$/i;
 const abbr=/^(UNICEF|UNHCR|IOM|UNESCO|UNOPS|UNFPA|UN Women|FAO|WFP)\b/i.exec(raw)?.[1];
 const name=namedMatch?.[0]||(specified?raw:byHost?.[0]||abbr||host||(placeholder.test(raw)?'Unattributed':raw||'Unattributed'));
 let family=j.channel||namedMatch?.[0]||families.find(f=>f.toLowerCase()===name.toLowerCase())||familyFor(specified?(hostOf(raw)||raw.toLowerCase()):host,{agency:raw});
 if(!j.channel&&family==='Other sources'){
   if(abbr)family='Other UN';
   else if(/\b(city of|city council|local government|municipality|department of|parliament of|district council|provincial government|central tender board)\b/i.test(specified?raw:j.buyer))family='Government & cities';
   else if(/^(SPC|Pacific Community|PIFS|Pacific Islands Forum|SPTO|FFA|USP)\b/i.test(specified?raw:j.buyer))family='Pacific institutions';
   else if(/\b(NGO|nonprofit|charity|Red Cross|Oxfam|Save the Children|World Vision)\b/i.test(specified?raw:j.buyer))family='Independent NGOs';
 }
 return {name,family,inferred:useLink};
}
export function tenderRoute(j){
 const eoi=/\b(?:EOI|REOI|supplier call|expressions? of interest)\b/i.test([j.source,j.next,j.reference,j.title].join(' '));
 if(j.category!=='Tender'&&!eoi)return '';
 if(/\b(?:roster|pre[ -]?qualified pool|supplier pool|by assignment|per assignment|call[- ]off|framework agreement)\b/i.test([j.title,j.window,j.selection].join(' ')))return 'Supplier pool';
 return eoi?'EOI':'Tender';
}
const sent=j=>['Submitted','Won','Lost'].includes(j.stage);
export const qualified=j=>sent(j)||j.stage==='Pursuing'||(j.stage==='New'&&j.fit==='Ready');
export function money(j){
 if(j.stage!=='Won'||!j.revenue||!j.currency)return '';
 return j.currency+' '+Number(j.revenue).toLocaleString('en-US',{maximumFractionDigits:2});
}
// Track each discovery cohort through to its current outcome. A bundled delivery
// has one source, credited to its earliest discovery, even if other links differ.
export function sourceReport(jobs,cutoff='',byFamily=false,tenders=true){
 const groups=new Map(),bids=new Map();
 function get(name){
   const key=name.toLowerCase();
   if(!groups.has(key))groups.set(key,{name,leads:[],qualified:0,bids:0,won:0,lost:0,amounts:new Map(),missing:0,inferred:0});
   return groups.get(key);
 }
 if(byFamily)families.forEach(get);
 for(const j of jobs){
   if(j.shelved||j.found<cutoff||(tenders&&!tenderRoute(j)))continue;
   const o=originOf(j),row=get(byFamily?o.family:o.name);
   row.leads.push(j);
   if(o.inferred)row.inferred++;
   if(qualified(j))row.qualified++;
   if(!sent(j))continue;
   const id=j.group?'group:'+j.group:'id:'+j.id;
   if(!bids.has(id))bids.set(id,{row,first:j,won:false,pending:false});
   const d=bids.get(id);
   if(j.found<d.first.found||j.found===d.first.found&&j.id<d.first.id){d.first=j;d.row=row}
   d.won ||= j.stage==='Won';d.pending ||= j.stage==='Submitted';
   if(j.stage==='Won'){
     if(money(j))row.amounts.set(j.currency,(row.amounts.get(j.currency)||0)+Math.round(Number(j.revenue)*100));
     else row.missing++;
   }
 }
 for(const d of bids.values()){
   d.row.bids++;
   if(d.won)d.row.won++;
   else if(!d.pending)d.row.lost++;
 }
 return [...groups.values()];
}
