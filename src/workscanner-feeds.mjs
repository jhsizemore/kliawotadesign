export const feeds = [
  ['Vanuatu Wok','https://vanuatuwok.vu/feed/'],
  ['Wok i Kik','https://www.wokikik.com/feeds/posts/default?alt=json&max-results=20'],
  ['We Work Remotely','https://weworkremotely.com/categories/remote-design-jobs.rss']
];
export function vila(now = Date.now()) {
  return new Date(now + 11*3600000).toISOString().slice(0,10);
}
function plain(value='') {
  const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
    .replace(/&(#\d+|#x[a-f\d]+|amp|lt|gt|quot|apos|nbsp);/gi,(_,entity)=>named[entity] ||
      String.fromCodePoint(Math.min(1114111,parseInt(entity.slice(entity[1]==='x'?2:1),entity[1]==='x'?16:10)||32)))
    .replace(/<[^>]{1,1500}>/g,' ').replace(/\s+/g,' ').trim();
}
export function parseFeed(i,text,now=Date.now()){
  const jobs=i===1?JSON.parse(text).feed.entry.map(e=>({
    title:plain(e.title.$t),url:e.link.find(l=>l.rel==='alternate')?.href,date:e.published.$t
  })) : text.split('<item>').slice(1).map(chunk=>{
    function tag(t){return plain(chunk.split('<'+t+'>')[1]?.split('</'+t+'>')[0])}
    return {title:tag('title'),url:tag('link'),date:tag('pubDate'),region:tag('region'),type:tag('type'),
      buyer:i===0?tag('description').match(/Company:\s*(.+?)\s*-\s*Job Type/i)?.[1]:''};
  });
  if(!jobs.length || !jobs.some(j=>j.url && isFinite(Date.parse(j.date)))) throw Error('No readable listings');
  const leads=[];
  for(const j of jobs){
    const ts=Date.parse(j.date);
    if(!j.title || !j.url?.startsWith('https://') || !isFinite(ts) || ts<now-7*86400000 || ts>now+3600000)continue;
    let buyer=j.buyer || feeds[i][0],title=j.title;
    if(i===2){
      if(!/^anywhere in the world$/i.test(j.region))continue;
      const split=title.indexOf(': ');
      if(split>0){buyer=title.slice(0,split);title=title.slice(split+2)}
    }else title=title.replace(/\s+[-–]\s+(Port Vila|Efate|Vanuatu|Luganville|Tanna|Santo)(,.*)?$/i,'');
    if(!/graphic|brand(?:ing)?|communicat|visual|illustrat|publication|copywrit|editorial|animation|motion (?:graphic|design)|marketing|multimedia|digital (?:design|content)|social media|layout|content (?:design|creator|writer)|creative (?:director|designer)|web design|infographic|videograph|art director|packaging design|print design|designer graphique|graphiste/i.test(title)) continue;
    if(/engineering|electrical|telecommunications|architectural|software developer|civil engineer/i.test(title))continue;
    if(!/\b(?:RFP|RFQ|RFT|REOI|EOI|ITB|tenders?|requests? for (?:proposals?|quotations?|bids?|tenders?)|expressions? of interest|invitation to bid|call for (?:proposals|interest|consultants)|appel d['’]offres|manifestation d['’]intérêt)\b/i.test(title))continue;
    if(title===title.toUpperCase()) title=title[0]+title.slice(1).toLowerCase();
    const url=new URL(j.url);
    for(const k of [...url.searchParams.keys()])if(k.startsWith('utm_'))url.searchParams.delete(k);
    leads.push({buyer,title,url:url.href,source:feeds[i][0],found:vila(now),stage:'New',category:'Tender',fit:'Check fit',
      region:i===2?'Worldwide':'Vanuatu',notes:'Listed '+vila(ts)+(j.type?' · '+j.type:'')+'. Confirm the scope, location, pay, deadline and written application route with the buyer.'});
  }
  return {leads,checked:jobs.length};
}
export async function collect(i){
  const r=await fetch(feeds[i][1],{redirect:'follow',signal:AbortSignal.timeout(15000),headers:{accept:'application/rss+xml, application/json, text/xml, */*'}});
  if(!r.ok)throw Error('HTTP '+r.status);
  const data=await r.text();
  if(data.length>3500000)throw Error('Feed exceeded size limit');
  return parseFeed(i,data);
}
