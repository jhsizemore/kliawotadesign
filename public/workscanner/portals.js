export function showPortals(root,rows){
  const h=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
  const flat=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const groups={'':'All','G':'Government','N':'NGOs','C':'Cities & regions','S':'Specialists'};
  const facets=k=>[...new Set(rows.map(r=>r[k]))].sort();
  const proposals=['Tenders','Consultancies','Suppliers'];
  const list=rows.map(r=>({...r,words:flat([r.id,groups[r.kind],r.focus,r.kind==='C'?'government':r.kind==='N'?'nonprofit':'',r.category==='Tenders'?'RFP RFQ procurement bid proposals':'',r.region==='United States'?'USA US':'',r.region==='Southeast Asia'?'SE Asia':'',r.name,r.title,r.place,r.region,r.category,r.access,r.existing,r.url].join(' '))}));
  const choices=(key,all,order)=>`<select aria-label="${all}" data-field="${key}"><option value="">${all}</option>${order.map(v=>`<option>${h(v)}</option>`).join('')}</select>`;
  root.innerHTML=`<div class="pi-head">
    <p>Explore sources for future sweeps. Page checks don’t confirm open jobs or daily coverage.</p>
    <div class="pi-groups">${Object.entries(groups).map(([k,t])=>`<button type="button" aria-pressed="${!k}" data-group="${k}">${t} <b>${list.filter(r=>!k||k===r.kind).length.toLocaleString("en")}</b></button>`).join('')}</div>
    <input type="search" placeholder="Search city, buyer, keyword or ID" aria-label="Search portals">
    <div class="pi-pair">${choices('focus','All topics',facets('focus'))}${choices('region','All regions',['Vanuatu','Pacific Islands','Australia','New Zealand','United States','India','Japan','Southeast Asia','Worldwide'])}</div>
    <div class="pi-pair">${choices('category','All types',['Contract sources','Tenders','Consultancies','Suppliers','Freelance','Careers','Grants','Open calls','Competitions'])}${choices('access','All access',['Public page','Browser check needed','Sign-in form present'])}</div>
    <div class="pi-actions"><button type="button" class="pi-reset">Reset filters</button><button type="button" class="pi-download">Export CSV ↓</button></div>
    <div class="pi-count"><strong role="status"></strong><span>Pages checked 15 Dec 2026</span></div>
  </div><div class="pi-items"></div><button class="pi-next" type="button">Show more</button>`;
  const $=s=>root.querySelector(s);
  let group='',limit=20,found=[];
  function page(){
    const count=Math.min(limit,found.length);
    $('[role=status]').textContent=found.length?`${found.length.toLocaleString("en")} ${found.length===1?"portal":"portals"}`:'No matching portals';
    $('.pi-download').disabled=!found.length;
    $('.pi-next').hidden=count===found.length;
    $('.pi-items').innerHTML=found.slice(0,count).map(r=>`<article>
      <div class="pi-label"><span>${groups[r.kind]} · ${h(r.id)}</span><b>${h(r.category)}</b></div>
      <a class="pi-link" href="${h(r.url)}" rel="noopener noreferrer" target="_blank"><span>${h(r.name)}</span> <span aria-hidden="true">↗</span></a>
      <div class="pi-sub">${h(r.place)} · ${h(r.focus)}<br>${h(new URL(r.url).hostname.replace(/^www\./,''))}</div>
      ${r.access==='Public page'?'':`<small>${h(r.access)}</small>`}
      <details><summary>Page check${r.existing?' · also in daily sources':''}</summary>
      <p>${h(r.title)}</p>
      <p>${h(r.access)} · ${h(r.checked.slice(0,10))} Vila${r.existing?` · Daily source ${h(r.existing)}`:''}</p>
      ${[...new Set([r.source,r.reference])].filter(u=>u&&u!==r.url).map(u=>`<a href="${h(u)}" rel="noopener noreferrer" target="_blank">${u===r.source?'Source site':'Directory'} ↗</a>`).join('')}
      </details></article>`).join('')||'<p>Try a different search or reset the filters.</p>';
  }
  function apply(){
    const terms=flat($('input').value).trim().split(/\s+/);
    const filters=[...root.querySelectorAll('select')].filter(el=>el.value);
    found=list.filter(r=>(!group||r.kind===group)&&terms.every(t=>r.words.includes(t))&&filters.every(el=>el.value==='Contract sources'?proposals.includes(r.category):r[el.dataset.field]===el.value));
    root.querySelectorAll('[data-group]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.group===group)));
    limit=20;page();
  }
  root.querySelectorAll('[data-group]').forEach(btn=>btn.onclick=()=>{group=btn.dataset.group;apply()});
  $('input').oninput=apply;
  root.querySelectorAll('select').forEach(el=>el.onchange=apply);
  $('.pi-reset').onclick=()=>{group='';root.querySelectorAll('select,input').forEach(el=>el.value='');apply()};
  $('.pi-next').onclick=()=>{const n=limit;limit+=20;page();$('.pi-items').children[n]?.querySelector('.pi-link')?.focus({preventScroll:true})};
  $('.pi-download').onclick=()=>{
    const fields=Object.keys(rows[0]);
    const csv=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,"'$&").replace(/"/g,'""')+'"';
    const text='\ufeff'+[fields.join(','),...found.map(r=>fields.map(k=>csv(r[k])).join(','))].join('\r\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));a.download=`Workscanner-portals-${found.length}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  };
  apply();
}
