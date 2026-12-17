/* The figures are vector path families. One field of moving points is shared by
   all four scenes. Between scenes every point travels to a different contour. */
window.Aido = (function () {
  'use strict';
  const el = id => document.getElementById(id);
  const nodes = selector => Array.from(document.querySelectorAll(selector));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement, frame = el('frame'), weave = el('weave');
  const canvas = el('stars'), dust = el('dust');
  const sky = canvas.getContext('2d'), gl = dust.getContext('2d');
  const panels = nodes('.stop'), dots = nodes('.rail a'), down = document.querySelector('.down');
  const figures = [el('spirit'), el('glass'), el('letter')];
  const irises = nodes('.iris');
  const clamp = (v,lo=0,hi=1) => Math.min(hi,Math.max(lo,v));
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = v => v*v*(3-2*v);
  const TAU = Math.PI*2;
  const colors = {rose:'#ffc2f5',ice:'#c2edff',gold:'#ffe0ab'};
  let seed = 707;
  function rand() { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; }
  let running=false, suspended=false, still=reduced.matches, sampled=false;
  let w=0,h=0,small=false,lastScene=-1,lastScroll=-1,phase=0,current=0;
  let baseX=0,baseY=0,figureWidth=0,dpr=1,raf=0,t0=0,t=0,lastStar=-1;
  let px=0,py=0,aimX=0,aimY=0,mouseX=-1e4,mouseY=-1e4,touchEnd=0;
  let scatter=0, scatterTime=-5, blink=3.1,closing=false, smiling=false;
  let pressed=false, pressStart=0, loose=0, holdKey, skipTap=false;
  let pack=[], constellation=[], points=[], rings=[], orbitStars=[];
  try { if (!still) still=localStorage.getItem('aido.still')==='yes'; } catch (_) {}
  const stops=['hub','one','two','else'];
  const touchable=matchMedia('(pointer:coarse)').matches;
  let audio=null, bus=null, audible=false;
  // The score is silent until explicitly enabled. All tones are synthesized.
  function chime(note, lag=0, strength=.097) {
    if (!audible || !audio || audio.state!=='running') return;
    const now=audio.currentTime+lag;
    for(const partial of [1,2,3.003]){
      const osc=audio.createOscillator(), g=audio.createGain();
      const volume=strength/(partial*partial);
      osc.frequency.value=note*partial;
      g.gain.setValueAtTime(.00001,now);
      g.gain.exponentialRampToValueAtTime(volume,now+.055);
      g.gain.exponentialRampToValueAtTime(.00001,now+3.8/partial);
      osc.connect(g);g.connect(bus);osc.start(now);osc.stop(now+4);
    }
  }
  function chord(i) {
    const base=[293.66,220,246.94,329.63][i];
    [1,1.5,2,2.25].forEach((r,k)=>chime(base*r,k*.19,.074));
  }
  function silence(){
    audible=false;
    if(audio && audio.state==='running') audio.suspend().catch(()=>{});
    el('song').setAttribute('aria-pressed','false');
    el('song').setAttribute('aria-label','开启星光音效');
  }
  el('song').addEventListener('click',async()=>{
    if(audible){silence();return;}
    try{
      if(!audio) {
        const Synth=window.AudioContext||window.webkitAudioContext;
        audio=new Synth();
        bus=audio.createGain();bus.gain.value=.58;bus.connect(audio.destination);
      }
      await audio.resume();
      audible=true;
      el('song').setAttribute('aria-pressed','true');
      el('song').setAttribute('aria-label','关闭星光音效');
      chord(current);
    }catch(_){silence();el('song').hidden=true;}
  });
  if (!window.AudioContext && !window.webkitAudioContext) el('song').hidden = true;

  function makeStars() {
    constellation=[];
    const total=Math.max(140,Math.min(640,Math.floor(w*h/2100)));
    for(let j=0;j<total;j++){
      const scale=Math.pow(rand(),5);
      constellation.push({x:rand()*w,y:rand()*h,b:rand()*TAU,v:.37+rand(),
        d:rand(),r:.27+scale*.88, c:rand()>.7?'#efd6fe':'#d7e6ff'});
    }
    orbitStars=[[.115,.26,4],[.83,.16,3.6],[.724,.79,3.1],[.232,.692,4.4],[.94,.665,2.5],[.444,.125,2.4],[.314,.855,2.2]];
    if(small) orbitStars=[[.11,.225,3],[.715,.16,2.9],[.756,.77,3.2],[.16,.66,2.3],[.38,.825,1.9]];
  }
  function diamond(ctx,x,y,r,c) {
    ctx.fillStyle=c;
    ctx.beginPath();
    ctx.moveTo(x,y-r*1.65);
    ctx.quadraticCurveTo(x+.13*r,y-.19*r,x+r,y);
    ctx.quadraticCurveTo(x+.12*r,y+.17*r,x,y+r*1.65);
    ctx.quadraticCurveTo(x-.15*r,y+.2*r,x-r,y);
    ctx.quadraticCurveTo(x-.13*r,y-.22*r,x,y-r*1.65);
    ctx.fill();
  }
  function light(ctx,x,y,r,col,alpha) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,'rgba(65,76,176,0)');
    ctx.globalAlpha=alpha;
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function backdrop() {
    sky.clearRect(0,0,w,h);
    const phaseShift=phase*16;
    for(const s of constellation){
      const z=1.5+s.d*6.5;
      const x=s.x+px*z+Math.sin(t*.13+s.b)*4;
      const y=(s.y+h*2+py*z-phaseShift*(1+s.d)+Math.cos(t*.22+s.b)*4)%h;
      sky.globalAlpha=.19+.63*(.5+.5*Math.sin(t*s.v+s.b));
      sky.fillStyle=s.c;
      sky.beginPath();sky.arc(x,y,s.r,0,TAU);sky.fill();
    }
    orbitStars.forEach(([u,v,r],j)=>{
      const x=u*w+px*8, y=v*h+py*6+Math.sin(t*.3+j)*4;
      light(sky,x,y,r*5.7,'#95acff',.23);
      sky.globalAlpha=.64+.34*Math.sin(t*1.3+j);
      diamond(sky,x,y,r,'#dde7ff');
    });
    // Elliptic paths, travelling points and airy bands of light around the head.
    const cx=baseX+px*14,cy=baseY+py*11;
    const size=figureWidth*.5;
    sky.save();
    sky.translate(cx,cy);
    sky.rotate(-.23+Math.sin(t*.17)*.026+phase*.19);
    const ombre=sky.createLinearGradient(-size*1.42,0,size*1.42,0);
    ombre.addColorStop(0,'#899dffc9');ombre.addColorStop(.45,'#9998f111');ombre.addColorStop(1,'#d19dffb8');
    sky.lineWidth=.76;
    sky.strokeStyle=ombre;
    for(let i=0;i<3;i++){
      const rx=size*(1.35+i*.091),ry=size*(.39+.042*i);
      sky.beginPath();sky.ellipse(0,0,rx,ry,0,0,TAU);
      sky.globalAlpha=i===0?.5:.24;
      sky.setLineDash(i===1?[1,7]:[]);sky.stroke();
      for(let j=0;j<3;j++){
        const a=.28 + j*TAU/3 + t*(.05+i*.013)+i*1.97+phase*.6;
        const x=rx*Math.cos(a),y=ry*Math.sin(a);
        const radius=j===0?2.6:1.28;
        light(sky,x,y,radius*7,'#a58aff',.39);
        sky.globalAlpha=.87;sky.fillStyle=i===2?'#ffcdee':'#cae9ff';
        sky.beginPath();sky.arc(x,y,radius,0,TAU);sky.fill();
      }
    }
    sky.restore();
    sky.globalAlpha=1;
    el('aether').style.transform='translate('+(px*3)+'%, '+py*2+'%)';
  }

  function sample(figure, n) {
    const paths=Array.from(figure.querySelectorAll('[data-thread]'));
    const inverse=figure.getCTM().inverse();
    let total=0;
    const spans=paths.map(e=>{
      const length=e.getTotalLength();
      total+=length;
      return {e,length,end:total,mat:inverse.multiply(e.getCTM()),color:colors[e.dataset.thread]||colors.ice};
    });
    const result=[];
    for(let i=0;i<n;i++){
      const d=(i+rand())/n*total;
      const s=spans.find(it=>it.end>=d);
      const p=s.e.getPointAtLength(s.length-(s.end-d)).matrixTransform(s.mat);
      // Spare samples travel with the primary point when the figure is unspun.
      const v=s.length-(s.end-d);
      const next=s.e.getPointAtLength(Math.min(s.length,v+5)).matrixTransform(s.mat);
      result.push({x:p.x,y:p.y,c:s.color,vx:next.x-p.x,vy:next.y-p.y});
    }
    for(let i=n-1;i>0;i--){
      const j=Math.floor(rand()*(i+1)), swap=result[j];
      result[j]=result[i]; result[i]=swap;
    }
    return result;
  }
  function prepare(){
    if(sampled)return;
    const n=touchable||small?1190:1880;
    pack=figures.map(f=>sample(f,n));
    pack.push(pack[0]);
    for(let i=0;i<n;i++) {
      const a=rand()*TAU, range=rand()**3*128+1;
      points.push({ox:Math.cos(a)*range,oy:Math.sin(a)*range,
        dx:Math.cos(a)*(30+rand()*444),dy:Math.sin(a)*(30+rand()*335),
        phi:rand()*TAU,speed:.5+rand(),r:rand()**3*1.88+.41,delay:rand()*.18});
    }
    sampled=true;
  }
  function drawDust() {
    const sc=figureWidth/1000;
    const x0=(mouseX-baseX)/sc+500, y0=(mouseY-baseY)/sc+350;
    gl.clearRect(-255,-180,1510,1060);
    const k=Math.min(2,Math.floor(phase)), from=pack[k],to=pack[k+1], f=phase-k;
    const spread=scatter*clamp((t-scatterTime)*5);
    const speed=t*.93;
    let links=0;
    for(let i=0;i<points.length;i++){
      const p=points[i],a=from[i],b=to[i];
      const u=ease(clamp((f-p.delay)/.82));
      const loss=still?0:Math.sin(u*Math.PI);
      const tumble=loss+.56*spread;
      const spin=p.phi+t*p.speed*.21;
      const z=still?0:2+Math.cos(spin)*2+loose*6;
      let x=mix(a.x,b.x,u)+p.ox+Math.cos(spin)*z + tumble*(p.dx+46*Math.cos(spin));
      let y=mix(a.y,b.y,u)+p.oy+Math.sin(spin)*z + tumble*(p.dy+59*Math.sin(spin));
      const tx=x-x0, ty=y-y0, r2=tx*tx+ty*ty;
      const pull=still?0:Math.max(0,1-r2/(15000+loose*26000));
      if(pull>0){
        x+=tx*pull*pull*.62+ty*pull*.28;
        y+=ty*pull*pull*.62-tx*pull*.28;
        if(links<9 && i%3===1){
          gl.globalAlpha=.29*pull;
          gl.strokeStyle=a.c;gl.lineWidth=.86;gl.beginPath();
          gl.moveTo(x0,y0);gl.lineTo(x,y);gl.stroke();links++;
        }
      }
      const c=u<.5?a.c:b.c;
      const bright=.16+.72*(.5+.5*Math.sin(speed*p.speed+p.phi));
      gl.globalAlpha=clamp(bright+.42*pull+.14*loss);
      const r=p.r*(1+.5*loss+pull*1.4+loose*.69+spread*.62)*Math.max(1,Math.min(1.68,.78/sc));
      if(loose>.01||spread>.01||loss>.18) {
        const power=clamp(loose+spread+loss);
        const amp=1+Math.sin(speed+p.phi)*.68;
        gl.globalAlpha=power*(.46+.34*amp);
        const sx=mix(a.vx,b.vx,u)*amp,sy=mix(a.vy,b.vy,u)*amp;
        gl.fillStyle=c;
        const dot=Math.max(.9, r*.54);
        gl.fillRect(x+sx,y+sy,dot,dot);
        gl.fillRect(x-sx*.73,y-sy*.73,dot,dot);
        gl.fillRect(x-sx*1.6+3*Math.sin(spin),y-sy*1.6+2*Math.cos(spin),dot,dot);
        gl.globalAlpha=clamp(bright+power*.55+.4*pull);
      }
      if(i%36===0&&p.r>.85) diamond(gl,x,y,r*2.5,c);
      else {gl.fillStyle=c;gl.fillRect(x-r/2,y-r/2,r,r);}
    }
    gl.globalAlpha=1;
    for(const beat of rings){
      const dt=(t-beat.t)/1.16;
      if(dt>1)continue;
      for(let i=0;i<28;i++){
        const a=i*TAU/28+dt*.39;
        const R=(1-(1-dt)**3)*(62+49*Math.cos(i*2.8)+32*Math.sin(i*4.1));
        gl.globalAlpha=(1-dt)**2;
        diamond(gl,beat.x+R*Math.cos(a),beat.y+R*Math.sin(a),2+4*Math.sin(i*.8)**2,i%2?colors.gold:colors.rose);
      }
    }
    gl.globalAlpha=1;
    rings=rings.filter(b=>t-b.t<1.16);
  }
  function size(){
    w=document.documentElement.clientWidth;
    h=panels[0].offsetHeight;
    small=(w<=680 && h>590) || w<=h;
    dpr=Math.min(window.devicePixelRatio||1,2);
    const ext=Math.max(innerHeight,h);
    canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(ext*dpr);
    canvas.style.width=w+'px';canvas.style.height=ext+'px';
    sky.setTransform(dpr,0,0,dpr,0,0);
    const width=Math.min(1230,small?w*1.015:w*.76,h*.84)*dpr;
    dust.width=Math.ceil(width*1.5);dust.height=Math.ceil(width*1.05);
    const ratio=dust.width/1500;
    gl.setTransform(ratio,0,0,ratio,250*ratio,175*ratio);
    makeStars();
    lastStar=-1;
    lastScroll=-1;
  }
  function shift(){
    if (!h) return;
    const v=clamp(scrollY/h,0,3);
    if (lastScroll===v)return;
    lastScroll=v;
    const next=Math.round(v);
    phase=still?next:v;
    const f=ease(phase-Math.floor(phase));
    const k=Math.floor(phase);
    const between=seq=>mix(seq[k],seq[Math.min(3,k+1)],f);
    const dims=small?
      [Math.min(1.01*w,h*.78), Math.min(1.12*w,h*.71), Math.min(.98*w,h*.68),Math.min(w,h*.7)]:
      [Math.min(w*.68,h*.788), Math.min(.64*w,h*.86), Math.min(.565*w,h*.82), Math.min(.634*w,h*.741)];
    baseX=w*(small ? .5 : between([.5,.699,.307,.5]));
    baseY=h*between(small?[.404,.369,.373,.395]:[.41,.48,.48,.404]);
    figureWidth=Math.min(1230,between(dims));
    frame.style.width=figureWidth+'px';
    frame.style.left=baseX+'px';
    frame.style.top=baseY+'px';
    if (next!==lastScene){
      if (lastScene>=0) chord(next);
      current=next;
      lastScene=next;
      dots.forEach((d,i)=>{
        d.classList.toggle('lit',i===next);
        if(i===next)d.setAttribute('aria-current','step');
        else d.removeAttribute('aria-current');
      });
      panels.forEach((p,i)=>{
        p.querySelectorAll('a').forEach(a=>{a.tabIndex=i===next?0:-1;});
        p.setAttribute('aria-hidden',String(next!==i));
      });
      down.href='#'+stops[(next+1)%4];
      down.title=next===3?'回到开头':'下一幕';
      down.setAttribute('aria-label',down.title);
      down.classList.toggle('back',next===3);
      weave.classList.toggle('away',next===3);
      el('aether').style.filter=['none','hue-rotate(-23deg)','hue-rotate(82deg)','hue-rotate(-30deg)'][next];
    }
    panels.forEach((p,i)=>{
      const part=clamp(1-Math.abs(phase-i)*2);
      p.style.opacity=String(ease(part));
      p.querySelector('.text').style.pointerEvents=part>.16?'auto':'none';
    });
    lastStar=-1;
  }
  function drawFigure(){
    const loss=Math.sin(Math.PI*(phase%1));
    const vanish=1-.95*loss*loss;
    const rise=still?0:Math.sin(t*1.13)*3.8;
    const swing=still?0:Math.sin(t*.83)*.42;
    const kick=still?0:scatter;
    const yaw=still?0:px*2.1;
    frame.style.transform='translate(-50%,-50%) translate('+(px*9)+'px,'+(rise+py*7)+'px) rotate('+(swing+yaw)+'deg)';
    figures.forEach((fig,i)=>{
      const delta=i===0 ? (phase<1.5?phase:phase-3) : phase-i;
      if(Math.abs(delta)>.64){
        if(fig.style.visibility!=='hidden')fig.style.visibility='hidden';
        return;
      }
      if(fig.style.visibility==='hidden')fig.style.visibility='visible';
      const opacity=vanish*clamp((.64-Math.abs(delta))/.24)*(1-.81*kick)*(1-.82*loose);
      fig.style.opacity=opacity.toFixed(3);
      const shrink=1-loss*.22+kick*.044;
      fig.style.transform='scale('+shrink+') rotate('+(delta*-14 + (i===0?0:Math.sin(t*.87)*1.34))+'deg)';
    });
    if(current===0||current===3){
      irises.forEach((elem,i)=>{
        elem.style.transform='translate('+(px*(i===0?5:-5))+'px,'+py*4+'px)';
      });
      const sleeping = current===3 && !smiling && (still || (t%8)>3.9);
      const lid=sleeping || (!still && !smiling && t>=blink && t<blink+.19);
      if(lid!==closing) {weave.classList.toggle('blink',lid);closing=lid;}
      if (t>=blink+.19)blink=t+3.5+rand()*3;
    }
  }
  function tick(time){
    raf=0;
    if(!running||suspended||document.hidden)return;
    const dt=!t0?0:Math.min(.055,(time-t0)/1000);
    const fps=small?30:45;
    if(!still && dt>0 && dt<1/fps-.002) {wake();return;}
    t0=time;
    if(!still) t+=dt;
    if(touchEnd && t>touchEnd && !pressed) {leave();touchEnd=0;}
    const decay=1-Math.exp(-dt*6);
    loose=still?0:mix(loose,pressed?1:0,1-Math.exp(-dt*(pressed?5:4)));
    if(!pressed && loose<.001)loose=0;
    px=still?0:mix(px,aimX,decay);py=still?0:mix(py,aimY,decay);
    if(!still && scatterTime>=0)scatter=Math.pow(clamp(1-(t-scatterTime)/1.22),2);
    if(smiling && t>scatterTime+1.48){smiling=false;weave.classList.remove('wink');}
    shift();
    if (lastStar<0 || t-lastStar>1/20){
      backdrop();
      lastStar=t;
    }
    drawFigure();
    drawDust();
    if(!still)wake();
  }
  function wake(){
    if(!raf && running && !document.hidden && !suspended)raf=requestAnimationFrame(tick);
  }
  function move(e){
    if(!running||suspended||still)return;
    mouseX=e.clientX;mouseY=e.clientY;
    aimX=clamp((mouseX-baseX)/figureWidth*2,-1,1);
    aimY=clamp((mouseY-baseY)/figureWidth*2.5,-1,1);
    if(e.pointerType==='touch')touchEnd=t+1.25;
  }
  function leave(){aimX=0;aimY=0;mouseX=-1e4;mouseY=-1e4;}
  function startPress(e) {
    if(still||!running||suspended||!e.isPrimary||e.button!==0||e.target.closest('a,button,nav,header'))return;
    if(Math.abs(e.clientX-baseX)>figureWidth*.5||Math.abs(e.clientY-baseY)>figureWidth*.35)return;
    skipTap=false;
    pressStart=e.pointerId;
    move(e);
    clearTimeout(holdKey);
    holdKey=setTimeout(()=>{
      if(!running||suspended||still)return;
      pressed=true;skipTap=true;
      chime(329.63);chime(493.88,.15);chime(739.99,.27);
    },260);
  }
  function release(e) {
    if(e && e.pointerId!==pressStart)return;
    clearTimeout(holdKey);
    if(pressed){pressed=false;chime(659.26);}
    pressStart=-1;
  }
  function tap(e) {
    if (!running||suspended||e.target.closest('a,button,nav,header'))return;
    const x=(e.clientX-baseX)*1000/figureWidth+500;
    const y=(e.clientY-baseY)*1000/figureWidth+350;
    if (x<0 || x>1000 || y<0 || y>700)return;
    if(skipTap){skipTap=false;return;}
    if(current===1 || current===2) {
      panels[current].querySelector('.enter').click();
      return;
    }
    if(still){
      weave.classList.toggle('wink');
      chime(783.99);
      return;
    }
    move(e);
    scatterTime=t;
    if (current===0||current===3) {smiling=true;weave.classList.add('wink');}
    rings.push({x,y,t});
    if(rings.length>3)rings.shift();
    chime([440,493.88,587.33,659.26,739.99,880][Math.floor(clamp(x/1000,0,.99)*6)]);
    chime(1174.66,.12,.03);
  }
  function motion() {
    root.classList.toggle('still',still);
    el('motion').setAttribute('aria-pressed',String(still));
    el('motion').title=still?'开启动画':'暂停动画';
    el('motion').setAttribute('aria-label',el('motion').title);
    if(still) {
      release();leave();scatterTime=-5;scatter=0;smiling=false;
      weave.classList.remove('wink');rings=[];
    }
    lastScroll=-1;lastStar=-1;t0=0;
    wake();
  }
  el('motion').addEventListener('click',()=>{
    still=!still;
    try{localStorage.setItem('aido.still',still?'yes':'no');}catch(_){}
    motion();
  });
  const onReduce=()=>{still=reduced.matches;motion();};
  if(reduced.addEventListener) reduced.addEventListener('change',onReduce);
  else if(reduced.addListener) reduced.addListener(onReduce);
  window.addEventListener('pointerdown',startPress,{passive:true});
  window.addEventListener('pointerup',release,{passive:true});
  window.addEventListener('pointercancel',release,{passive:true});
  window.addEventListener('blur',()=>release());
  window.addEventListener('pointermove',move,{passive:true});
  document.addEventListener('pointerleave',leave,{passive:true});
  document.addEventListener('click',tap);
  window.addEventListener('scroll',wake,{passive:true});
  window.addEventListener('resize',()=>{if(running){size();wake();}});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && audible) silence();
    t0=0;wake();
  });
  motion();
  return {
    activate(on) {
      if(on && !running){
        running=true; t0=0; size();prepare();shift();backdrop();drawFigure();drawDust();
      } else if(!on){
        running=false;release();leave();if(audible)silence();
      }
      wake();
    },
    suspend(b){suspended=b;if(b)release();t0=0;wake();},
    paused(){return still;}
  };
})();
