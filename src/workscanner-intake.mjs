import {vila} from './workscanner-feeds.mjs';

// Bid marketplaces, crowdsourced design contests and freelance matching services.
// Apply this rule to source identity, never to free-form notes about a supplier.
const markets=[
 'freelancer.com','freelancer.co.uk','freelancer.com.au','freelancer.co.nz','freelancer.in',
 'freelancer.ca','freelancer.de','freelancer.es','freelancer.fr','freelancer.ph','freelancer.pk',
 'freelancer.sg','freelancer.co.za','freelancer.com.bd','freelancer.mx','freelancer.co.id',
 'upwork.com','fiverr.com','peopleperhour.com','twine.net','twine.fm','storetasker.com',
 'designcrowd.com','designcrowd.com.au','designcrowd.co.uk','crowdspring.com','designhill.com',
 '99designs.com','99designs.com.au','99designs.co.uk','guru.com','toptal.com','workana.com',
 'truelancer.com','designcontest.com','hatchwise.com','48hourslogo.com','designbro.com',
 'bark.com','contra.com','freelancermap.com','project4hire.com','malt.com','designcrowd.ca'
];
const brand=/\b(?:freelancer\s*\.\s*(?:com|co|in|net|ca|au|de|es|fr|pk|sg|ph|mx)|upwork|fiverr|people\s*per\s*hour|twine\.(?:net|fm)|store\s*tasker|design\s*crowd|crowdspring|designhill|99\s*designs|guru\.com|toptal|workana|truelancer|designcontest|hatchwise|48hourslogo|designbro|bark\.com|contra\.com|freelancermap|project4hire|malt\.com)\b/i;
export function marketplace(j){
  const norm=v=>String(v||'').normalize('NFKC').trim();
  const source=norm(j.source);
  if(/^(?:freelancer|twine|guru|pph|contra)(?:$|\s*[·•:|#–—/-])/i.test(source)
    ||brand.test([source,norm(j.buyer),norm(j.reference)].join(' '))
    ||/(?:^|[·|])\s*(?:freelancer|twine|pph)\s*$/i.test(norm(j.buyer)))return true;
  try{
    const host=new URL(j.url).hostname.toLowerCase().replace(/\.$/,'');
    return markets.some(h=>host===h||host.endsWith('.'+h))||
      /(^|\.)(?:freelancer|designcrowd|99designs)\.(?:com?\.|co\.)?[a-z]{2}$/.test(host);
  }catch{return false}
}

// A reviewed buyer notice must document a selection process and lead eligibility.
// A category or a creative keyword alone is insufficient.
export function tenderIssue(j,now=Date.now()){
  if(marketplace(j))return 'marketplace';
  if(j.category!=='Tender'||!/^https?:\/\//i.test(j.url)||!j.due||
     !j.selection?.trim()||!j.eligibility?.trim()||!j.next?.trim())return 'unreviewed';
  if(j.due<vila(now)||j.due===vila(now)&&j.time&&j.time<new Date(now+39600000).toISOString().slice(11,16))return 'closed';
  return '';
}
