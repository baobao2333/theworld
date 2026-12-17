/* Star positions are sampled offline. The browser only receives loose points. */
window.Aido = (function () {
  'use strict';
  const el = id => document.getElementById(id);
  const nodes = selector => Array.from(document.querySelectorAll(selector));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement, canvas=el('stars'), sky=canvas.getContext('2d');
  const panels = nodes('.stop'), dots = nodes('.rail a'), down = document.querySelector('.down');
  const clamp = (v,lo=0,hi=1) => Math.min(hi,Math.max(lo,v));
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = v => v*v*(3-2*v);
  const TAU = Math.PI*2;
  let seed = 707;
  function rand() { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; }
  let running=false, suspended=false, still=reduced.matches;
  let w=0,h=0,small=false,lastScene=-1,lastScroll=-1,phase=0,current=0;
  let baseX=0,baseY=0,figureWidth=0,raf=0,t0=0,t=0;
  let px=0,py=0,aimX=0,aimY=0,mouseX=-1e4,mouseY=-1e4,touchEnd=0;
  let pressed=false, pressStart=-1, gather=0, holdKey, skipTap=false;
  let rippleTime=-8,rippleX=0,rippleY=0;
  try { if (!still) still=localStorage.getItem('aido.still')==='yes'; } catch (_) {}
  const stops=['hub','one','two','else'];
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

  // One radial falloff shared by all points of the same color. Only this
  // generated disk of light is stamped onto the screen, never the study.
  function glow(rgb) {
    const s=document.createElement('canvas');
    s.width=s.height=48;
    const g=s.getContext('2d'), grad=g.createRadialGradient(24,24,0,24,24,24);
    for(const [radius,alpha] of [[0,1],[.1,1],[.18,.85],[.27,.29],[.47,.094],[1,0]]){
      grad.addColorStop(radius,'rgba('+rgb+','+alpha+')');
    }
    g.fillStyle=grad;g.fillRect(0,0,48,48);
    return s;
  }
  const palette=['213,230,255','133,189,255','250,180,220','255,112,163','255,202,122'].map(glow);

  // The fourth scene is a colder echo of the first.
  const clouds=JSON.parse(el('stardata').textContent).map(a=>Int16Array.from(a));
  clouds.push(clouds[0].slice());
  for(let i=3;i<clouds[3].length;i+=4){
    if(clouds[3][i]>1)clouds[3][i]=(i%7<2 ? 1 : 0);
  }
  const origins=[512,538,538,512];
  const particles=[], background=[];
  for(let i=0;i<clouds[0].length/4;i++){
    const a=rand()*TAU, distance=.06+.94*rand()**2;
    const light=rand()**6;
    particles.push({
      dx:Math.cos(a)*distance,dy:Math.sin(a)*distance,
      phase:rand()*TAU, speed:.44+rand()*.72, depth:rand(),
      size:2.15+rand()*2.43+light*6.73, power:.3+.34*rand()+light*.53
    });
  }
  for(let i=0;i<960;i++){
    const b=rand()**8;
    background.push({x:rand(),y:rand(),size:2.6+rand()*2.5+b*5.4,
      light:.19+rand()*.42+b*.5,phase:rand()*TAU,color:rand()<.36?1:rand()<.17?2:0});
  }
  function point(x,y,diameter,alpha,tint) {
    const r=diameter*.5;
    sky.globalAlpha=Math.min(1,alpha);
    sky.drawImage(palette[tint],x-r,y-r,diameter,diameter);
  }
  function size(){
    w=root.clientWidth;
    h=panels[0].offsetHeight;
    small=(w<=680 && h>590) || w<=h;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const ext=Math.max(innerHeight,h);
    canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(ext*dpr);
    canvas.style.width=w+'px';canvas.style.height=ext+'px';
    sky.setTransform(dpr,0,0,dpr,0,0);
    sky.globalCompositeOperation='lighter';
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
      [Math.min(w*1.078,h*.84), Math.min(1.22*w,h*.76), Math.min(1.1*w,h*.73), Math.min(1.04*w,h*.72)]:
      [Math.min(w*.765,h*.91), Math.min(.674*w,h*.93), Math.min(.595*w,h*.86), Math.min(.71*w,h*.80)];
    baseX=w*(small ? .5 : between([.5,.699,.307,.5]));
    baseY=h*between(small?[.398,.369,.373,.365]:[.398,.48,.48,.375]);
    figureWidth=Math.min(1270,between(dims));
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
      rippleTime=-8;release();
      el('aether').style.filter=['none','hue-rotate(-23deg)','hue-rotate(110deg)','hue-rotate(-30deg)'][next];
    }
    panels.forEach((p,i)=>{
      const part=clamp(1-Math.abs(phase-i)*2);
      p.style.opacity=String(ease(part));
      p.querySelector('.text').style.pointerEvents=part>.16?'auto':'none';
    });
  }
  function paint() {
    if(!w||!h)return;
    sky.clearRect(0,0,w,Math.max(innerHeight,h));
    const stars=Math.min(background.length,Math.round(140+w*h/2100));
    for(let i=0;i<stars;i++){
      const s=background[i], glimmer=Math.sin(t*.73+s.phase);
      point(s.x*w+px*s.size,s.y*h+py*s.size-phase*s.size,
        s.size,s.light*(.8+.19*glimmer),s.color);
    }
    const k=Math.floor(phase), f=ease(phase-k), between=4*f*(1-f);
    const next=Math.min(3,k+1), from=clouds[k], to=clouds[next];
    const portrait=mix(k===0||k===3 ? 1 : 0,next===3 ? 1 : 0,f);
    const breathe=.5+.5*Math.sin(t*.58-.92);
    const slack=(1-gather)*mix(.035+.037*breathe,.043+.064*breathe,portrait);
    const span=figureWidth;
    const natural=Math.min(particles.length, 660+2.55*span);
    const drawCount=mix(natural,Math.min(particles.length,natural*2),gather);
    const count=Math.ceil(drawCount);
    const origin=mix(origins[k],origins[next],f);
    const density=Math.min(1.1,.54+span/1550);
    const strength=.91+.33*gather-.47*between;
    const tx=baseX+px*5, ty=baseY+py*4+Math.sin(t*.85)*3;
    const ridge=span*(t-rippleTime)*.61;
    const curl=between*2.65+(.16+slack)*Math.sin(t*.55);
    const cos=Math.cos(curl),sin=Math.sin(curl);
    for(let i=0;i<count;i++){
      const p=particles[i], j=i*4;
      const anchor=i<2 ? portrait : 0;
      const iris=i<32 ? portrait : 0;
      const phi=p.phase+t*p.speed;
      const wave=Math.sin(phi), orbit=Math.cos(phi);
      const spread=slack*(1-.42*iris-.48*anchor) + .52*between;
      const u=mix(from[j],to[j],f)/1536-.5;
      const v=(mix(from[j+1],to[j+1],f)-origin)/1536;
      const parallax=12*(p.depth-.5);
      const wobble=span*(.002+.006*p.depth)*(1-.82*gather);
      let x=tx+span*(u+spread*(p.dx*cos-p.dy*sin))+wave*wobble+px*parallax;
      let y=ty+span*(v+spread*(p.dy*cos+p.dx*sin))+orbit*wobble+py*parallax;
      if(mouseX>=0){
        const dx=x-mouseX,dy=y-mouseY, d2=dx*dx+dy*dy;
        const push=.52*(1-gather)*Math.max(0,1-d2/8400)**2;
        x+=dx*push;y+=dy*push;
      }
      let ring=0;
      if(!still && ridge<span*.94){
        const dx=x-rippleX,dy=y-rippleY,d=Math.sqrt(dx*dx+dy*dy);
        ring=Math.max(0,1-Math.abs(d-ridge)/(span*.104))**2*(1-ridge/span);
        const push=ring*span*.033/(d+1);
        x+=dx*push;y+=dy*push;
      }
      const glow=mix(from[j+2],to[j+2],f)/99;
      const twinkle=.78+.2*wave+.1*Math.sin(p.phase*6+t*1.83);
      // Stars change color individually while in flight.
      const tint=f>.22+.56*p.depth ? to[j+3] : from[j+3];
      const energy=(.3+.99*glow)*p.power*twinkle*strength*Math.min(1,(drawCount-i)/90);
      const intensity=mix(energy,.94,anchor);
      const size=mix(p.size*(.82+.47*glow),3.3+p.size*.39,iris);
      const diameter=mix(size,16,anchor)*density;
      // A few brighter stars cast a much wider, faint, circular bloom.
      if(anchor || p.size>8.5)point(x,y,diameter*4.2,intensity*(.062+anchor*.08),tint);
      point(x,y,diameter*(1+ring),intensity+.52*ring,tint);
    }
    sky.globalAlpha=1;
  }
  function tick(time){
    raf=0;
    if(!running||suspended||document.hidden)return;
    const dt=!t0?0:Math.min(.065,(time-t0)/1000);
    if(!still && dt>0 && dt<1/30-.002 && scrollY/h===lastScroll){wake();return;}
    t0=time;
    if(!still)t+=dt;
    if(touchEnd && t>touchEnd && !pressed){leave();touchEnd=0;}
    const decay=1-Math.exp(-dt*6);
    gather=still?0:mix(gather,pressed?1:0,1-Math.exp(-dt*(pressed?3.6:2.5)));
    if(!pressed && gather<.001)gather=0;
    px=still?0:mix(px,aimX,decay);py=still?0:mix(py,aimY,decay);
    shift();paint();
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
    if(!running||suspended||!e.isPrimary||e.button!==0||e.target.closest('a,button,nav,header'))return;
    if(Math.abs(e.clientX-baseX)>figureWidth*.5||Math.abs(e.clientY-baseY)>figureWidth*.35)return;
    skipTap=false;
    if(still)return;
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
    if(!still) {
      move(e);
      rippleX=e.clientX;rippleY=e.clientY;rippleTime=t;
    }
    chime([440,493.88,587.33,659.26,739.99,880][Math.floor(clamp(x/1000,0,.99)*6)]);
    chime(1174.66,.12,.03);
  }
  function motion() {
    root.classList.toggle('still',still);
    el('motion').setAttribute('aria-pressed',String(still));
    el('motion').title=still?'开启动画':'暂停动画';
    el('motion').setAttribute('aria-label',el('motion').title);
    if(still){release();leave();rippleTime=-8;gather=0;px=py=0;}
    lastScroll=-1;t0=0;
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
    if(document.hidden){release();leave();if(audible)silence();}
    t0=0;wake();
  });
  motion();
  return {
    activate(on) {
      if(on && !running){
        running=true; t0=0; size();shift();paint();
      } else if(!on){
        running=false;release();leave();gather=0;rippleTime=-8;if(audible)silence();
      }
      wake();
    },
    suspend(b){suspended=b;if(b)release();t0=0;wake();},
    paused(){return still;}
  };
})();
