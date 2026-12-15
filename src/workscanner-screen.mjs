export const labels=['Checked — opportunities found','Checked — nothing suitable','Login required','Inaccessible','Archived or inactive','Unchecked'];
export const board=r=>r.role==='Notice board'||r.role==='Mixed calls';
export const creative=/graphic[ -]?(?:design|art|production)|visual (?:design|identity|story|communication)|design (?:services|of (?:a |the )?(?:visual|report|campaign|publication|book|brochure|logo))|layout|typesett|brand(?:ing| identity)|illustrat|infograph|visuali[sz]ation|editorial|copy[- ]?edit|communication(?:s| campaign| material| strateg)|outreach|awareness campaign|communication et|digital content|multimedia|multi-media|storytell|animation|filmmak|audio.?visual|photograph|videograph|video production|web(?:site)? design|motion design|creative (?:services|agency|designer)|art director|concept art|logo\b|pitch(?:es|ing)?\b|call for (?:artists|designers|submissions|writers|pitches)|freelance|product packaging|contribut(?:e|ors)|open call|mise en page|graphis[mt]|graphique|maquett|création visuelle|identité visuelle|diseño|diagramaci[oó]n|maquetaci[oó]n|ilustraci[oó]n|comunicaci[oó]n|campaña|comunicaç|diagramaç|design gr[aá]fico|infograf|дизайн|верстк|вёрстк|коммуникаци|инфографик|иллюстрац|تصميم|إنتاج إعلامي|حملة|التواصل|視覺|视觉|設計|设计|排版|イラスト|デザイン|ロゴ|กราฟิก|thiết kế|desain grafis|reka bentuk|tasarım|grafik tasar|графічн|комунікац/i;
const empty=/\b(?:no (?:current |active |available |open |new |published |procurement )*(?:procurement notices|tenders|solicitations|calls for proposals|requests for proposals|bid opportunities|vacancies|invitations to bid|openings|competitions) (?:are |currently |available|open|at (?:present|this time)|found)|there are (?:currently )?no (?:active |open |current )?(?:tenders|notices|calls for proposals|procurement opportunities|vacancies)|aucun appel d.offres en cours|no hay (?:licitaciones|convocatorias) (?:abiertas|vigentes))\b/i;
const gate=/sign in to (?:access|view|continue)|please log in to (?:view|access)|log in to view|login required|access by invitation only|connexion requise/i;
const stop=/^just a moment|verify you are human|checking your browser|enable javascript and cookies to continue|^attention required!|access denied|request blocked|sorry, you have been blocked/i;
const prev=/^(?:next(?: page)?|suivant|siguiente|next ›|page 2|2|›|»|далее|próximo)$/i;
const safe=t=>String(t||'').replace(/https?:\/\/\S+/g,'[link]').replace(/\S+@\S+\.\S+/g,'[email]').replace(/\s+/g,' ').trim();
const clip=(t,n=150)=>safe(t).slice(0,n);
export function safeUrl(s){
  try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password&&!u.port&&u.href.length<=520&&!/(?:token|session|authuser|signature|sig|password|secret|key)=|safelinks\.protection|mail\.google|chat\.reddit/i.test(s)}catch{return false}
}
export function screen(src,page){
 const lines=page?.lines||[],links=page?.links||[],text=lines.join('\n'),checked_at=page?.at||'';
 const title=clip(page?.title||src.agency,80);
 const hits=[],seen=new Set();
 for(const [t,u] of links){
   if(!creative.test(t)||t.length<8||!safeUrl(u)||seen.has(u)||/\/(?:tags?|newsroom|taxonomy|categories|category)\//i.test(u))continue;
   hits.push({title:clip(t,180),url:u});seen.add(u);if(hits.length>=8)break;
 }
 const dates=lines.filter(l=>/calendar_today.*20\d\d/.test(l)).map(l=>clip(l.replace('calendar_today',''),45));
 const matches=lines.filter(t=>creative.test(t)&&t.length>=12);
 const more=links.some(([t])=>prev.test(t));
 const result=(n,e)=>({status:labels[n],checked_at,evidence:clip(e,520),notices:[],hits:n===5?hits:[],sample:n===5?matches.slice(0,4).map(t=>clip(t,200)):[]});
 if(!checked_at)return result(5,'Not attempted yet.');
 if(page.code===401||page.code===407)return result(2,'Authentication required by the source ('+page.code+'). Public notices need separate verification.');
 if(page.error){
   if(/Manual file|Private parameter|Non-public|rate limit/i.test(page.error))return result(5,page.error+'. Requires a separate check.');
   return result(3,'Could not inspect '+src.agency+' · '+page.error+'. No independent board coverage established.');
 }
 if(stop.test(title+' '+text.slice(0,600)))return result(3,title+' · access challenge prevented content review.');
 if((page.password&&lines.length<35)||gate.test(text.slice(0,900)))return result(2,title+' · sign-in or supplier invitation required. Check public notices separately.');
 if(page.truncated||text.length<60||/\{\{\s*(?:code|title|notice|row|vm\.)/i.test(text))return result(5,title+' · incomplete or dynamically loaded results. Open the listing and check its result pages.');
 const no=lines.find(l=>empty.test(l));
 if(no&&!more&&!hits.length&&!matches.length&&board(src))return result(1,title+' · explicitly empty. '+clip(no,190));
 if(src.role==='Archive'&&dates.length&&dates.every(d=>Number(d.match(/20\d\d/)?.[0]||9999)<Number(checked_at.slice(0,4))-1)&&!more&&!/20(?:2[6-9]|[3-9]\d)/.test(text)){
   return result(4,src.office+' · historical calls only. Visible dates '+dates[0]+' to '+dates.at(-1)+'. '+clip(lines.find(l=>l.length>45),92));
 }
 if(src.agency==='UNFPA'&&src.role==='Mixed calls'&&dates.length&&!more&&!matches.length&&!hits.length&&lines.some(t=>/requests for proposals|call for submissions/i.test(t))&&lines.every(l=>!/[\u0600-\u06ff\u4e00-\u9fff\u0400-\u04ff\u0900-\u097f]/.test(l))){
   const excerpts=lines.filter((l,i)=>lines[i+1]?.includes('calendar_today')).slice(0,2).map(t=>clip(t,92));
   if(excerpts.length)return result(1,src.office+' · screened all '+dates.length+' visible dated calls for creative work ('+dates[0]+' to '+dates.at(-1)+'). No matching subject. '+excerpts.join(' / '));
 }
 if(src.role==='Access guide'&&src.agency==='UNDP'&&!hits.length&&!more&&!matches.length){
   const terms=lines.filter(l=>/supplier code of conduct|vendor protest|eligibility of vendors|procurement protest|vendor registration|vendor sanctions/i.test(l)&&l.length<110);
   if(terms.length>=2&&!lines.some(t=>/\b(?:20\d\d|UNDP-[A-Z]{3}-\d+|deadline|closing date)\b/i.test(t)))return result(1,src.office+' · supplier guidance. '+terms.slice(0,3).map(t=>clip(t,77)).join(' / ')+'. No direct creative assignment listed. The notice board is separate.');
 }
 const lead=hits[0]?.title||clip(matches[0],140);
 const sample=clip(lines.find(t=>t.length>35)||lines[0],105);
 const desc=lead?'Possible match to assess. '+lead:'Scope and open notices still need review. '+sample;
 return result(5,title+' · '+(more?'Pagination needs checking. ':'')+(dates.length?dates[0]+' – '+dates.at(-1)+'. ':'')+desc);
}
export function totals(rows){
 const count=rows.reduce((a,r)=>{const i=labels.indexOf(r.status);a[i]++;return a},[0,0,0,0,0,0]);
 return {count,total:rows.length,attempted:rows.filter(r=>r.checked_at).length,reviewed:count[0]+count[1],boards:rows.filter(r=>board(r)&&labels.indexOf(r.status)<2).length,barriers:count[2]+count[3],flags:rows.filter(r=>r.status===labels[5]&&(r.hits?.length||r.sample?.length)).length};
}
