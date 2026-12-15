// Decorative nautical chart. Coordinates describe an illustration only.
export function paint(root){
  const canvas=root.querySelector('canvas');
  if(!canvas)return;
  const ctx=canvas.getContext('2d');
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const r=Math.min(devicePixelRatio,2);
    canvas.width=w*r;canvas.height=h*r;
    ctx.setTransform(r,0,0,r,0,0);
    const banner=!!canvas.closest('.banner');
    const m=banner||w>h*1.4;
    const scale=banner?Math.min(0.75,w/890):m?Math.min(w/720,h/360):Math.min(w/700,h/675);
    const x=m?w*.76:w*.51,y=m?h*.54:h*.515;
    ctx.translate(x,y);ctx.scale(scale,scale);
    const line=(a,b,c,d,col,width=1)=>{
      ctx.strokeStyle=col;ctx.lineWidth=width;
      ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();
    };
    const circle=(x,y,r,col,weight=1,fill=false)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      ctx.lineWidth=weight;
      if(fill){ctx.fillStyle=col;ctx.fill()}
      else{ctx.strokeStyle=col;ctx.stroke()}
    };
    for(let i=-24;i<=24;i++){
      line(i*56,-1300,i*56,1300,'#8fd6c017',.9);
      line(-1300,i*56,1300,i*56,'#8fd6c017',.9);
    }
    for(let i=-5;i<6;i++)for(let j=-5;j<6;j++){
      const X=i*112,Y=j*112;
      line(X-3,Y,X+3,Y,'#98d8b63f');line(X,Y-3,X,Y+3,'#98d8b63f');
    }
    let seed=4593;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const island=(ax,ay,rx,ry,angle,phase,layers=14)=>{
      ctx.save();ctx.translate(ax,ay);ctx.rotate(angle);
      for(let l=layers;l>=0;l--){
        ctx.beginPath();
        for(let i=0;i<=600;i++){
          const t=i/600*2*Math.PI, s=phase+l*.043, damp=1/(1+l*.09);
          const wave=(.17*Math.sin(3*t+s)+.12*Math.cos(5*t-s)+.067*Math.sin(9*t+2*s)+.045*Math.cos(14*t+.5*s)+.05*Math.cos(18*t+phase)+.027*Math.cos(27*t+phase)+.021*Math.sin(45*t+s)+.017*Math.cos(76*t+phase)+.009*Math.sin(145*t+.1))*damp;
          const a=(rx*(1+wave)+l*5.9)*Math.cos(t),b=(ry*(1+wave)+l*5.9)*Math.sin(t);
          if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b);
        }
        ctx.closePath();
        ctx.strokeStyle=l===0?'#7fd9b4a8':l%4===0?'#5adac345':'#73c5b526';
        ctx.lineWidth=l===0?1.3:1;ctx.stroke();
        if(l===0){
          ctx.fillStyle='#11615a';ctx.fill();ctx.clip();
          for(let i=0;i<rx*ry*.46;i++){
            ctx.fillStyle='rgba(139,236,184,'+rand()*.52+')';
            ctx.fillRect((rand()-.5)*rx*3.1,(rand()-.5)*ry*3.1,rand()*2.3,rand()*1.9);
          }
          for(let i=-380;i<=380;i+=6)line(i,-200,i+148,200,'#93ffcd23',.8);
        }
      }
      ctx.restore();
    };
    island(-315,-340,138,126,.55,6,26);island(338,360,153,130,-.9,1.5,29);
    island(-22,16,111,87,-.25,1.7,8);island(61,-87,25,11,-.38,2,2);
    island(-59,-102,19,18,.1,4,3);island(-80,-149,9,13,.2,2.1,2);
    island(184,-248,28,75,.75,7.3,11);island(-208,205,33,14,-.4,6,12);
    island(-123,304,21,12,.42,2,6);island(230,-334,8,7,0,3,2);
    for(let i=0;i<360;i+=2){
      ctx.rotate(Math.PI/90);
      line(0,-236,0,i%10===0?-247:-240,i%10===0?'#cbf4d6a6':'#9aedda73',1);
    }
    for(const rr of [56,112,168,224])circle(0,0,rr,'#b5ffe669',1);
    line(-265,0,265,0,'#a6efcf78');line(0,-265,0,265,'#a6efcf78');
    ctx.setLineDash([3,6]);circle(0,0,280,'#d0fbe840');ctx.setLineDash([]);
    const angle=-.87;
    const sweep=ctx.createConicGradient(angle-1.25,0,0);
    sweep.addColorStop(0,'#72f7af00');sweep.addColorStop(1.25/Math.PI/2,'#aaffad9c');
    ctx.fillStyle=sweep;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,224,angle-1.25,angle);ctx.fill();
    line(0,0,224*Math.cos(angle),224*Math.sin(angle),'#c5ffbe',1.8);
    for(const [x,y] of [[0,0],[119,-133],[-111,-76],[-79,43],[86,94],[-130,159]]){
      const c=x===86?'#ffd78d':'#c6ffad';
      const g=ctx.createRadialGradient(x,y,1,x,y,24);
      g.addColorStop(0,c+'7e');g.addColorStop(1,c+'00');
      circle(x,y,24,g,.1,true);circle(x,y,10,c+'97');circle(x,y,4.3,c,1,true);
    }
    ctx.fillStyle='#bce7d6';ctx.font='13px monospace';ctx.textAlign='center';
    for(const [t,x,y] of [['N',0,-275],['W',-277,5],['E',277,5],['S',0,288]])ctx.fillText(t,x,y);
  }
  draw();
  const observer=new ResizeObserver(()=>{if(canvas.isConnected)draw();else observer.disconnect()});
  observer.observe(canvas);
}
