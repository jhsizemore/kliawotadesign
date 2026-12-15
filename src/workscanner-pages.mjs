import {screen,safeUrl} from './workscanner-screen.mjs';

const normalize=s=>s.replace(/&#(\d{1,6});/g,(_,v)=>String.fromCodePoint(+v)).replace(/&(?:amp|nbsp|quot|rsquo|lt|gt);/gi,k=>({'&amp;':'&','&nbsp;':' ','&quot;':'"','&rsquo;':'’','&lt;':'<','&gt;':'>'}[k]||' ')).replace(/\s+/g,' ').trim();
const plain=s=>normalize(s.replace(/<[^>]{0,1800}>/g,' '));
function parse(raw,url){
 const title=plain(raw.match(/<title[^>]*>([^<]{1,300})/i)?.[1]||'');
 const password=/<input[^>]{0,450}type=["']?password/i.test(raw);
 const main=raw.match(/<main\b[^>]*>([\s\S]+?)<\/main>/i)?.[1]||raw;
 const pieces=main.split(/<\/(?:p|h[1-6]|li|tr|article|div|section|br|a)>/i);
 const links=[],seen=new Set();
 for(const m of main.matchAll(/<a\b[^>]{0,1500}?\bhref\s*=\s*["']([^"']{1,500})["'][^>]{0,1000}>([\s\S]{1,1600}?)<\/a>/gi)){
   if(m[1].startsWith('#'))continue;
   try{
     const u=new URL(normalize(m[1]),url);u.hash='';
     for(const k of [...u.searchParams.keys()])if(k.startsWith('utm_')||k==='_gl')u.searchParams.delete(k);
     const text=plain(m[2]).slice(0,250);
     if(!safeUrl(u.href)||!text||seen.has(u.href+text))continue;
     seen.add(u.href+text);links.push([text,u.href]);
     if(links.length>600)break;
   }catch{}
 }
 const lines=[...new Set(pieces.map(plain).filter(l=>l.length>2))];
 return {title,password,links,lines:lines.slice(0,1400),truncated:lines.length>1400||links.length>600};
}
async function readPage(src){
 let url=new URL(src.url);
 const signal=AbortSignal.timeout(12500);
 for(let n=0;n<5;n++){
    const res=await fetch(url.href,{signal,redirect:'manual',headers:{'User-Agent':'Kliawota-Workscanner/1.0 (+https://kliawota.design/workscanner)','Accept':'text/html, application/xhtml+xml, application/xml, text/plain;q=0.8','Accept-Language':'en,fr;q=0.8,*;q=0.5'}});
    if(res.status>=300&&res.status<400&&res.headers.has('location')){
      const dest=new URL(res.headers.get('location'),url);
      await res.body?.cancel();
      if(!safeUrl(dest.href)||dest.protocol!=='https:'||dest.hostname.replace(/^www\./,'')!==url.hostname.replace(/^www\./,'')){
        if(/login|identity|oauth|authenticat|sign.?in/i.test(dest.hostname+dest.pathname))return {code:401};
        return {error:'Manual file or external redirect'};
      }
      url=dest;continue;
    }
    if(!res.ok){await res.body?.cancel();return {code:res.status,error:'HTTP '+res.status}}
    if(!/html|xml|text\/plain/i.test(res.headers.get('content-type')||'')){
      await res.body?.cancel();return {error:'Manual file review needed'};
    }
    const cleaner=new HTMLRewriter();
    for(const selector of ['script','style','svg','nav','footer','noscript','template','aside'])cleaner.on(selector,{element(e){e.remove()}});
    const transformed=cleaner.transform(res);
    const reader=transformed.body.getReader();
    const decoder=new TextDecoder();let text='',cut=false;
    try{
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        text+=decoder.decode(value,{stream:true});
        if(text.length>1550000){cut=true;await reader.cancel();break}
      }
    }finally{reader.releaseLock()}
    const data=parse(text+decoder.decode(),url.href);
    data.truncated ||= cut;
    return data;
 }
 return {error:'Manual file or repeated redirect'};
}
export async function inspect(src){
 let page;
 try{page=await readPage(src)}
 catch(e){page={error:/timeout|abort/i.test(e.name+' '+e.message)?'Request timed out':'Unable to retrieve public content'}}
 const at=new Date().toISOString();
 return {limited:page.code===429,result:screen(src,{...page,at})};
}
