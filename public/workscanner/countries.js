export function showCountries(root,{places,rows}){
  const h=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
  const flat=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const aliases={GB:'uk britain',US:'usa america',TR:'turkey',AE:'uae dubai',CI:'ivory coast',CD:'drc democratic republic congo',CZ:'czech republic',MM:'burma',KR:'republic of korea',TL:'east timor',CV:'cape verde',VN:'viet nam',FM:'federated states of micronesia',LA:'lao pdr',SZ:'swaziland',PS:'palestinian territories',VA:'vatican',TW:'taiwan',PG:'png'};
  const loc=new Map(places.map(p=>[p.code,p]));
  const list=rows.map(r=>{
    const p=loc.get(r.code),domain=new URL(r.url).hostname.replace(/^www\./,'');
    const search=[p.name,p.code,p.iso3,p.region,p.area,aliases[p.code],r.name,r.id,r.category,r.focus,r.channel,r.title,r.existing,r.url,r.access,r.signal,r.category==='Tenders'?'procurement bids rfp proposal rfq':'',r.category==='Careers'?'jobs vacancies':'',p.region==='Oceania'?'Pacific':'',p.area==='South-eastern Asia'?'southeast asia sea':''];
    return {...r,country:p.name,region:p.region,area:p.area,domain,words:flat(search.join(' '))};
  });
  const order=r=>r.code==='VU'?0:r.region==='Oceania'?1:2;
  list.sort((a,b)=>order(a)-order(b));
  const num=n=>n.toLocaleString('en');
  const facets=k=>[...new Set(list.map(r=>r[k]))].sort();
  const choices=(key,all,order)=>`<select aria-label="${all}" data-field="${key}"><option value="">${all}</option>${order.map(v=>`<option>${h(v)}</option>`).join('')}</select>`;
  const placeOptions=ps=>ps.map(p=>`<option value="${h(p.code)}">${h(p.name)}</option>`).join('');
  root.innerHTML=`<div class="pi-head">
    <p>Explore English-language pages for jobs, tenders and grants. Daily scans cover a subset. Check eligibility in each brief.</p>
    <select data-field="code" aria-label="Country or territory"><option value="">All countries and territories</option>
      <optgroup label="Countries">${placeOptions(places.filter(p=>p.group!=='Other markets'))}</optgroup>
      <optgroup label="Other markets and territories">${placeOptions(places.filter(p=>p.group==='Other markets'))}</optgroup>
    </select>
    <input type="search" placeholder="Search places or keywords" aria-label="Search country sources">
    <div class="pi-pair">${choices('region','All regions',facets('region'))}${choices('category','All types',['Contracts',...facets('category')])}</div>
    <div class="pi-pair">${choices('channel','All channels',['Institution','Local board','Country search'])}${choices('focus','All topics',facets('focus'))}</div>
    <div class="pi-actions"><button type="button" class="pi-reset">Reset filters</button><button type="button" class="pi-download">Export CSV ↓</button></div>
    <div class="pi-count"><strong role="status"></strong><span></span></div>
    <p class="wc-active"></p>
    <p class="wc-note" hidden></p>
  </div><div class="pi-items"></div><button class="pi-next" type="button">Show more</button>`;
  const $=s=>root.querySelector(s);
  let limit=20,found=[];
  function page(){
    const count=Math.min(limit,found.length),markets=new Set(found.map(r=>r.code)),sites=new Set(found.map(r=>r.domain));
    $('[role=status]').textContent=found.length?`${num(found.length)} ${found.length===1?"link":"links"}`:'No matching links';
    $('.pi-count span').textContent=found.length?`${num(sites.size)} ${sites.size===1?'host':'hosts'} · ${markets.size===1?found[0].country:num(markets.size)+' markets'}`:'';
    const only=found.length&&found.every(r=>r.signal==='Directory filter only');
    const note=$('.wc-note');
    note.hidden=!only;
    note.textContent=only?'The publisher lists this location. Check that the filter is active when you open the board.':'';
    $('.pi-download').disabled=!found.length;
    $('.pi-next').hidden=count===found.length;
    $('.pi-items').innerHTML=found.slice(0,count).map(r=>`<article>
      <div class="pi-label"><span>${h(r.country)}</span><b>${h(r.category)}</b></div>
      <a class="pi-link" href="${h(r.url)}" rel="noopener noreferrer" target="_blank"><span>${h(r.name)}</span> <span aria-hidden="true">↗</span></a>
      <div class="pi-sub">${h(r.channel)} · ${h(r.focus)}<br>${h(r.domain)}</div>
      ${r.signal==='Directory filter only'?'<small>Directory filter only · Confirm location</small>':''}
      ${r.access==='Public page'?'':`<small>${h(r.access)}</small>`}
      <details><summary>Page check · ${h(r.signal)}</summary>
      <p>${h(r.title)}</p>
      <p>${h(r.access)} · ${h(r.checked.slice(0,10))} Vila</p>
      <p>${h(r.id)}${r.existing?` · Also indexed as ${h(r.existing)}`:''}</p>
      ${r.reference!==r.url?`<a href="${h(r.reference)}" rel="noopener noreferrer" target="_blank">Source directory ↗</a>`:''}
      </details></article>`).join('')||'<p>Try another place or reset your filters.</p>';
  }
  function apply(){
    const terms=flat($('input').value).trim().split(/\s+/);
    const filters=[...root.querySelectorAll('select')].filter(el=>el.value);
    $('.wc-active').textContent=filters.filter(el=>el.dataset.field!=='code'&&el.value.length>=13).map(el=>el.value).join(' · ');
    found=list.filter(r=>terms.every(t=>r.words.includes(t))&&filters.every(el=>el.value==='Contracts'?['Tenders','Consultancies','Suppliers'].includes(r.category):r[el.dataset.field]===el.value));
    limit=20;page();
  }
  $('input').oninput=apply;
  root.querySelectorAll('select').forEach(el=>el.onchange=()=>{
    const place=$('[data-field=code]'),region=$('[data-field=region]');
    if(region.value&&place.value&&loc.get(place.value).region!==region.value)(el===place?region:place).value='';
    apply();
  });
  $('.pi-reset').onclick=()=>{root.querySelectorAll('select,input').forEach(el=>el.value='');apply()};
  $('.pi-next').onclick=()=>{const n=limit;limit+=20;page();$('.pi-items').children[n]?.querySelector('.pi-link')?.focus({preventScroll:true})};
  $('.pi-download').onclick=()=>{
    const fields=['country','area','region',...Object.keys(rows[0])];
    const csv=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,"'$&").replace(/"/g,'""')+'"';
    const text='\ufeff'+[fields.join(','),...found.map(r=>fields.map(k=>csv(r[k])).join(','))].join('\r\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));a.download=`Workscanner-countries-${found.length}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  };
  apply();
}
