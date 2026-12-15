// An illustrative Pacific island chain. All moving parts share one 20-second clock.
const TAU = Math.PI * 2;
const PERIOD = 20_000;
const RADIUS = 224;
const STRIDE = 832;
const OFFSET = 54;
const BEARING = Math.PI/4;
const FLOW_X = -Math.sin(BEARING), FLOW_Y = Math.cos(BEARING);
const START_ANGLE = -.87;
const ECHO_MS = 1150;
// Each pair specifies an actual beam crossing in milliseconds and distance from
// the hub. From the moment it is lit, the return follows that patch of terrain.
const crossings = [
  [720,131],[1600,168],[3800,155],[4710,194],[6320,170,true],
  [8030,130],[10050,141],[11830,109],[13190,144],[14860,114,true],
  [16260,152],[17850,119],[18720,135]
].map(([at,r,amber])=>{
  const angle=START_ANGLE+TAU*at/PERIOD;
  return {at,x:r*Math.cos(angle),y:r*Math.sin(angle),color:amber?'#ffd47c':'#d3ffac'};
});

function echo(hit,time){
  const age=(time-hit.at+PERIOD)%PERIOD;
  if(age>=ECHO_MS)return;
  const distance=STRIDE*age/PERIOD;
  const x=hit.x+distance*FLOW_X,y=hit.y+distance*FLOW_Y;
  const edge=Math.min(1,(RADIUS-Math.hypot(x,y))/14);
  if(edge<=0)return;
  const progress=age/ECHO_MS;
  const opacity=(1-progress*progress)**2*edge;
  return {x,y,progress,opacity};
}
let terrain, release;
const surface = (w,h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
};

function islands(){
  // Build the coastline and depth lines once. The same seeded relief is visible
  // at every screen size, even after navigation, resizing or a suspended tab.
  const n=641, step=2, half=(n-1)/2, field=new Float32Array(n*n).fill(120);
  let seed=493;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const ridges=[
    [-60,14,82,53,-.72],[-87,44,47,40,.3],[-20,-23,61,33,-.3],
    [-93,-9,33,20,.82],[-31,26,22,39,-.24],[-76,78,20,33,.34],
    [-138,1,14,20,-.6],[-113,-68,28,18,-.15],[-138,-100,11,14,.45],
    [-35,-119,37,18,-.68],[-13,-154,17,8,.13],[38,-85,13,9,-.5],
    [123,-74,76,27,-.98],[97,-40,38,19,-.45],[158,-110,32,24,.4],
    [169,-157,12,19,-.2],[137,12,16,10,-.7],
    [72,118,64,37,-.76],[103,77,26,22,.7],[24,138,29,21,-.5],
    [128,147,12,18,.6],[146,110,20,11,-.6],[-52,188,30,16,.43],
    [-209,210,53,30,.8],[-247,146,55,21,-.5],[-277,224,22,13,.38],
    [-153,334,33,63,.51],[-190,300,18,13,-.86],
    [-173,-353,35,24,.27],[-113,-298,72,40,.6],[-63,-246,47,22,.78],
    [-136,107,15,13,0],[-42,-178,15,25,-.8],
    [51,-127,48,23,-.62],[100,-123,28,17,.5],
    [180,278,120,61,-.75],[201,213,44,48,.27],[116,303,47,33,-1.14],
    [50,355,41,21,.23],[-5,316,12,16,-.1],[23,268,20,10,-.7],
    [114,-329,78,46,-.9],[145,-282,29,42,-.33],[238,-197,61,25,.48],
    [306,25,77,40,-.98],[287,72,47,32,-.2],[271,-18,17,14,.15]
  ];
  for(const [cx,cy,a,b,t] of ridges){
    const c=Math.cos(t),s=Math.sin(t),reach=Math.max(a,b)+108;
    for(let j=Math.max(0,Math.floor((cy-reach)/step)+half);j<n&&j<=(cy+reach)/step+half;j++){
      const y=(j-half)*step-cy;
      for(let i=Math.max(0,Math.floor((cx-reach)/step)+half);i<n&&i<=(cx+reach)/step+half;i++){
        const x=(i-half)*step-cx,u=x*c+y*s,v=y*c-x*s;
        // Expand both axes offshore so that narrow reefs have wide shallow shelves.
        const d=Math.sqrt(u*u+v*v);
        const edge=d?d/Math.sqrt((u/a)**2+(v/b)**2):Math.min(a,b);
        const k=j*n+i;
        field[k]=Math.min(field[k],d-edge);
      }
    }
  }
  for(const [pitch,amplitude] of [[32,25],[16,16],[8,10],[4,5],[2,3],[1,1.9]]){
    const size=Math.ceil(n/pitch)+1,noise=Float32Array.from({length:size*size},()=>rand()-.5);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const k=y*n+x;
      if(field[k]>92)continue;
      const ix=Math.floor(x/pitch),iy=Math.floor(y/pitch),p=iy*size+ix;
      const a=x/pitch-ix,b=y/pitch-iy;
      field[k]+=amplitude*((1-b)*((1-a)*noise[p]+a*noise[p+1])+b*((1-a)*noise[p+size]+a*noise[p+size+1]));
    }
  }
  // Interpolate each contour crossing and join consecutive edges into closed paths.
  function contour(level){
    const path=new Path2D(),links=new Map();
    const pair=(a,b)=>{
      if(!links.has(a))links.set(a,[]);
      if(!links.has(b))links.set(b,[]);
      links.get(a).push(b);
      links.get(b).push(a);
    };
    for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
      const k=y*n+x,a=field[k]<level,b=field[k+1]<level,c=field[k+n+1]<level,d=field[k+n]<level;
      if(a===b&&b===c&&c===d)continue;
      const sides=[];
      if(a!==b)sides.push(k*2);
      if(b!==c)sides.push(k*2+3);
      if(c!==d)sides.push((k+n)*2);
      if(d!==a)sides.push(k*2+1);
      pair(sides[0],sides[1]);
      if(sides.length===4)pair(sides[2],sides[3]);
    }
    for(const entry of links.keys()){
      let e=entry,prev=-1;
      while(links.has(e)){
        const options=links.get(e),k=e>>1,v=e%2;
        const t=(level-field[k])/(field[k+(v?n:1)]-field[k]);
        const x=(k%n-half+(v?0:t))*step,y=(Math.floor(k/n)-half+(v?t:0))*step;
        if(prev<0)path.moveTo(x,y);else path.lineTo(x,y);
        links.delete(e);
        const next=options[0]===prev?options[1]:options[0];
        prev=e;e=next;
      }
      path.closePath();
    }
    return path;
  }
  const ctx=surface(2304,2304);
  ctx.translate(1152,1152);
  ctx.scale(2,2);
  ctx.lineJoin='round';
  for(const level of [66,52,39,29,20,14,9,5,0,-8,-18,-30]){
    const path=contour(level);
    if(level===0){
      ctx.fillStyle='#12645d';
      ctx.fill(path,'evenodd');
      ctx.save();
      ctx.clip(path,'evenodd');
      ctx.fillStyle='#a7ffd836';
      for(let i=0;i<65000;i++)ctx.fillRect(rand()*1000-500,rand()*1000-500,1.35,1.35);
      ctx.strokeStyle='#a4ffcd19';
      ctx.lineWidth=1;
      ctx.beginPath();
      for(let x=-650;x<600;x+=5){ctx.moveTo(x,-500);ctx.lineTo(x+214,500)}
      ctx.stroke();
      ctx.restore();
    }else if(level===9||level===20){
      ctx.fillStyle='#35d8bb0c';
      ctx.fill(path,'evenodd');
    }
    ctx.lineWidth=level===0?1.7:level===9||level===29?1.15:.9;
    ctx.strokeStyle=level===0?'#8cecc5c7':level<0?'#a5ffd63b':level<=14?'#66dac45b':level<=35?'#65ddc737':'#66d0c526';
    ctx.stroke(path);
  }
  return ctx.canvas;
}

function dial(scale,banner){
  const size=Math.ceil(600*scale),ctx=surface(size,size);
  ctx.translate(size/2,size/2);
  ctx.scale(size/600,size/600);
  function line(x,y,a,b,color,width){
    ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
  }
  function circle(r,color,width){
    ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();
  }
  const pen=banner?1.55:1;
  for(let i=0;i<180;i++){
    ctx.rotate(TAU/180);
    line(0,-236,0,i%5===0?-247:-240,i%5===0?'#cbf4d6bf':'#9aedda68',pen);
  }
  for(const r of [56,112,168])circle(r,'#b5ffe665',pen);
  circle(RADIUS,'#aaf7d5bc',pen*1.2);
  line(-265,0,265,0,'#a6efcf76',pen);
  line(0,-265,0,265,'#a6efcf76',pen);
  ctx.setLineDash([3,6]);circle(280,'#d0fbe84a',pen);ctx.setLineDash([]);
  ctx.fillStyle='#bce7d6';ctx.font='13px monospace';ctx.textAlign='center';
  for(const [t,x,y] of [['N',0,-275],['W',-277,5],['E',277,5],['S',0,288]])ctx.fillText(t,x,y);
  return ctx.canvas;
}

function frame(ctx,width,height,banner,face,map,phase){
  const angle=phase+START_ANGLE;
  const time=PERIOD*phase/TAU;
  const travel=STRIDE*((phase-BEARING)/TAU);
  ctx.clearRect(-width,-height,2*width,2*height);
  // Rotate the repeating strip into a southwest track. The grid and the
  // instrument stay fixed. Transparent margins overlap outside the coastlines.
  ctx.save();
  ctx.rotate(BEARING);
  const reach=Math.min((width+height)*Math.SQRT1_2,height*Math.SQRT2+576+OFFSET);
  const top=Math.floor((-reach-576-travel)/STRIDE)+1;
  for(let i=top;travel+i*STRIDE-576<reach;i++){
    ctx.drawImage(map,OFFSET-576,travel+i*STRIDE-576,1152,1152);
  }

  ctx.restore();

  // A bright return from solid ground, a softer tail over the water.
  ctx.save();
  ctx.rotate(angle);
  const arc=1.25;
  const wedge=new Path2D();
  wedge.moveTo(0,0);wedge.arc(0,0,RADIUS,-arc,0);wedge.closePath();
  function beam(stops){
    if(!ctx.createConicGradient)return stops[1][1];
    const g=ctx.createConicGradient(-arc,0,0);
    for(const [p,c] of stops)g.addColorStop(p*arc/TAU,c);
    return g;
  }
  ctx.globalCompositeOperation='source-atop';
  ctx.fillStyle=beam([[0,'#8fffa900'],[.38,'#80ffc133'],[.88,'#afff9e97'],[1,'#e7ffc7bd']]);
  ctx.fill(wedge);
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle=beam([[0,'#59ffb300'],[.5,'#6fffa340'],[.88,'#99ff9379'],[1,'#ccff9998']]);
  ctx.fill(wedge);
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(RADIUS,0);
  for(const [px,c] of [[17,'#95ffae1c'],[8,'#abff9b38'],[banner?3.2:1.9,'#e0ffbc']]){
    ctx.lineWidth=px;ctx.strokeStyle=c;ctx.stroke();
  }
  ctx.restore();

  ctx.beginPath();
  for(let x=-Math.ceil(width/56)*56;x<width;x+=56){
    ctx.moveTo(x,-height);ctx.lineTo(x,height);
  }
  for(let y=-Math.ceil(height/56)*56;y<height;y+=56){
    ctx.moveTo(-width,y);ctx.lineTo(width,y);
  }
  ctx.strokeStyle='#85dcc220';ctx.lineWidth=banner?1.45:1;ctx.stroke();
  ctx.drawImage(face,-300,-300,600,600);
  for(const hit of crossings){
    const signal=echo(hit,time);
    if(!signal)continue;
    const {x,y,progress,opacity}=signal;
    const power=(1-progress)**2,color=hit.color;
    ctx.save();
    ctx.globalAlpha=opacity;
    const r=25+power*19;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+'d0');g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
    ctx.strokeStyle=color;ctx.lineWidth=banner?2.2:1.5;
    ctx.beginPath();ctx.arc(x,y,11+progress*25,0,TAU);ctx.stroke();
    ctx.fillStyle=power>.7?'#ffffec':color;
    ctx.beginPath();ctx.arc(x,y,(banner?6:4.5)+power*2,0,TAU);ctx.fill();
    ctx.restore();
  }
}

export function paint(root){
  release?.();
  const canvas=root.querySelector('canvas');
  if(!canvas)return;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const banner=!!canvas.closest('.banner');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let raf=0,face,map,w,h,visible=true,stopped=false;
  function draw(time){
    const phase=reduced.matches?0:TAU*((time%PERIOD)/PERIOD);
    if(face)frame(ctx,w,h,banner,face,map,phase);
  }
  function step(time){
    raf=0;
    if(!canvas.isConnected)return dispose();
    draw(time);
    if(!stopped&&visible&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(step);
  }
  function refresh(){
    cancelAnimationFrame(raf);
    if(!stopped&&visible&&!document.hidden)step(document.timeline?.currentTime??performance.now());
  }
  function layout(){
    if(!canvas.isConnected)return dispose();
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const dpr=Math.min(devicePixelRatio||1,2);
    const compact=banner||height<=300;
    const scale=banner?Math.min(width/985,height/407):compact?Math.min(width/870,height/465):Math.min(width/700,height/675);
    const x=compact?width*(banner&&width<350 ? .785 : .758):width*.54,y=height*(compact ? .51 : .515);
    w=width/scale;h=height/scale;
    const cw=Math.round(width*dpr),ch=Math.round(height*dpr);
    if(face&&canvas.width===cw&&canvas.height===ch)return;
    canvas.width=cw;canvas.height=ch;
    ctx.setTransform(scale*dpr,0,0,scale*dpr,x*dpr,y*dpr);
    terrain??=islands();
    // Resample fine contours only on resize to avoid shimmer during subpixel motion.
    const pixels=Math.ceil(1152*scale*dpr);
    if(pixels<terrain.width){
      const layer=surface(pixels,pixels);
      layer.imageSmoothingQuality='high';
      layer.drawImage(terrain,0,0,pixels,pixels);
      map=layer.canvas;
    }else map=terrain;
    face=dial(scale*dpr,banner);
    refresh();
  }
  const resize=new ResizeObserver(layout);
  const view=new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()});
  function dispose(){
    stopped=true;
    cancelAnimationFrame(raf);
    resize.disconnect();view.disconnect();
    reduced.removeEventListener('change',refresh);
    document.removeEventListener('visibilitychange',refresh);
    if(release===dispose)release=null;
  }
  release=dispose;
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  resize.observe(canvas);view.observe(canvas);
  layout();
}
