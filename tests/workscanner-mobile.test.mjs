import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {readFile} from 'node:fs/promises';

// Exercise both entry screens with synthetic API data and no real network access.
let run=0;
async function openBoard(t,{signedIn=false,lite=false,desktop=false,phone=false,memory=8,starter=false}={}){
  const requests=[];
  let cleanUrl,canvasCalls=0;
  const canvas={isConnected:true,getContext(){canvasCalls++;throw Error('Canvas unavailable')}};
  const nodes=Object.fromEntries(['#app','.main','#results','#toast','#sheet'].map(key=>[key,{
    innerHTML:'',addEventListener(){},close(){},replaceChildren(){},
    querySelector(sel){return sel==='canvas'&&this.innerHTML.includes('<canvas')?canvas:null}
  }]));
  const state=signedIn?{
    signedIn,scans:[],sweeps:[],audits:[],
    jobs:[{id:'example',stage:'New',buyer:'Test',title:'Design brief',source:'UNGM',
      category:'Design',fit:'Ready',found:'2026-12-20'}]
  }:{signedIn,needsLink:!starter};
  const globals={
    location:new URL('https://example.org/workscanner/'+(lite?'?lite=1':'')+(starter?'#key=sample':'')),
    history:{replaceState(a,b,url){cleanUrl=url}},
    document:{querySelector:s=>nodes[s],addEventListener(){}},
    window:{addEventListener(){},matchMedia:()=>({matches:desktop})},
    navigator:{userAgentData:{mobile:phone},deviceMemory:memory},
    fetch:async path=>{
      requests.push(path);
      return {ok:true,json:async()=>path.endsWith('/state')?state:{ok:true}};
    }
  };
  for(const [key,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]});
  }
  await import('../public/workscanner/app.js?test='+ ++run);
  await nextTurn();
  const markup=nodes[signedIn?'.main':'#app'].innerHTML;
  assert.match(markup,signedIn?/<h1>Daily scan<\/h1>/:/<form id="login">/);
  if(signedIn)assert.match(nodes['#results'].innerHTML,/Design brief/);
  assert.deepEqual(requests,starter?['/workscanner/api/device','/workscanner/api/state']:['/workscanner/api/state']);
  return {markup,cleanUrl,canvas,canvasCalls};
}

for(const signedIn of [false,true]){
  const screen=signedIn?'job list':'sign-in';
  test(screen+' on a phone never requests a canvas',async t=>{
    const page=await openBoard(t,{signedIn});
    assert.match(page.markup,/radar-still\.webp/);
    assert.doesNotMatch(page.markup,/<canvas/);
    assert.equal(page.canvasCalls,0);
  });
  test(screen+' in light mode omits all radar artwork',async t=>{
    const page=await openBoard(t,{signedIn,lite:true,desktop:true,starter:!signedIn});
    assert.doesNotMatch(page.markup,/radar-still|<canvas/);
    assert.equal(page.canvasCalls,0);
    if(!signedIn)assert.equal(page.cleanUrl,'/workscanner/?lite=1');
  });
}
for(const [label,options] of [['large phone',{phone:true}],['low-memory desktop',{memory:4}]]){
  test(label+' uses the still even with a mouse',async t=>{
    const page=await openBoard(t,{desktop:true,...options});
    assert.match(page.markup,/radar-still\.webp/);
    assert.equal(page.canvasCalls,0);
  });
}
test('the still is a small WebP',async()=>{
  const bytes=await readFile(new URL('../public/workscanner/radar-still.webp',import.meta.url));
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.ok(bytes.length<100_000);
});
test('a desktop canvas failure leaves sign-in usable',async t=>{
  await import('../public/workscanner/chart.js');
  const page=await openBoard(t,{desktop:true});
  assert.equal(page.canvasCalls,1);
  assert.match(page.canvas.outerHTML,/radar-still\.webp/);
  assert.match(page.markup,/name="password"/);
});
