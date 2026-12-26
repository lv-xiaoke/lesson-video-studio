import type {Beat} from '../../../shared/pixel';
import {painter,wave,type Brush} from './paint';
import {routines,type Cue} from './acts';
import {ease,phase,up,pt} from './motion';
import {puppy,bot,arm,glove,paw} from './cast';
import {counter,bowl,steam} from './props';

const {cos,sin,round}=Math;
function decorate({p,t,g}:Cue){
  const {c,box,glow,fade}=p;
  if(t.set==='rain'){
    for(const x of [25,454])glow(x,38,62,'#ffb437',.17+.07*wave(g*.018));
    // Draw raindrops behind the window rails.
    c.save();c.beginPath();
    for(const [x,w] of [[43,29],[76,29],[110,29],[144,28],[180,29],[214,28],[247,28],[279,16]])
      for(const [y,h] of [[62,24],[92,23],[121,23],[151,22]])c.rect(x,y,w,h);
    c.clip();
    for(let i=0;i<111;i++){
      const x=40+(i*67%256),y=62+((i*73+g*(2.1+(i%5)*.4))%120);
      box(x,y,1,2+i%7,i%2?'#9dfbff80':'#b6d9f545');
    }
    c.restore();glow(176,127,88,'#f69842',.07);
  }else if(t.set==='kitchen'){
    for(const x of [24,452])glow(x,66,87,'#ffc664',.22+.04*sin(g*.23));
    fade(.52,()=>steam(p,443,117,g,.69));
    for(let i=0;i<10;i++)box(420+i*5,168,3,2+3*(1+sin(g*.58+i*15)),'#68deff9e');
  }else{
    glow(88,84,120,'#ffcf7c',.12+.05*wave(g*.014));
    for(let i=0;i<27;i++){
      const t=g/41+i*3.2;
      const x=15+(i*61)%305+13*sin(t),y=33+(i*47)%169+9*cos(t);
      fade((1+wave(g*.017+i*.21))*.37,()=>box(x,y,i%2+1,i%2+1,'#fff4c0'));
    }
  }
}
function cover({p,t}:Cue){
  puppy(p,{x:106,y:123,s:1.17,look:.72,face:'wow',f:6,mouth:0,tilt:.08});
  bot(p,{x:376,y:118,s:1.09,face:'smile',f:6,mouth:0,look:-.85,tilt:-.09});
  arm(p,pt(346,165),pt(302,161),-.57,1.1);
  arm(p,pt(405,166),pt(442,143),.45,1.06);
  glove(p,pt(442,143),false,1.16,.37);
  counter(p,false,20);
  paw(p,pt(64,181),1.08);paw(p,pt(164,165),1.18,true,-.27);
  p.oval(240,208,86,9,'#723331');
  bowl(p,t.soup,240,205,1.3,8);
  steam(p,240,135,8,.99);glove(p,pt(305,162),false,1.15,-.32,true);
  p.sparkle(175,112,6);p.sparkle(306,116,5);p.sparkle(312,75,5,'#ffe45c');
}
function streak(p:Brush,g:number,a:number,fromRight=false){
  p.fade(a,()=>{
    for(let i=0;i<32;i++){
      const x=(g*30+31*i)%650-100;
      p.box(fromRight?480-x:x,9*i,28+(i*47)%132,1+i%3,'#ffda84');
    }
  });
}

export function paintFrame(ctx:CanvasRenderingContext2D,shot:Beat,f:number,bg:CanvasImageSource,poster=false){
  if(!shot.stage)throw new Error('缺少面馆舞台说明');
  const p=painter(ctx),t=shot.stage;
  const u=phase(f,0,shot.frames-1),g=f+shot.from;
  const talk=shot.lip?.[f-shot.first]??(f>=shot.first&&f<shot.second?2+Math.round(2*wave(f/8)):0);
  const data:Cue={p,t,u,g,f,talk,shot};
  const pan=ease(u,0,1);
  const stop=t.beat==='stop';
  const hit=stop?up(u,.37,.515):0;
  const zoom=poster?1:1+(shot.camera==='close'?.053:shot.camera==='push'?.065*pan:shot.camera==='follow'?.045:.01)+.032*hit;
  const motion=poster?0:hit*5*wave(g*.24)+(shot.camera==='follow'?(pan-.5)*15:0);
  const dy=poster?0:hit*4*wave(g*.18);
  ctx.save();ctx.imageSmoothingEnabled=false;
  p.box(0,0,480,270,'#482433');
  // The camera moves at two depths. The physical table and the hands have the same origin.
  ctx.save();
  ctx.translate(round(240*(1-zoom*.994)+motion*.58)-2,round(120*(1-zoom)+dy*.5));
  ctx.scale(zoom,zoom);
  ctx.drawImage(bg,0,0,482,271);
  p.box(0,0,482,271,t.set==='sun'?'#331c4033':stop?'#170e2842':'#22163730');
  if(t.beat==='save')p.box(0,0,482,271,'#24183552');
  decorate(data);
  if(stop)streak(p,g,.5*up(u,.15,.367),true);
  ctx.restore();
  ctx.save();
  ctx.translate(round(240*(1-zoom)+motion),round(120*(1-zoom)+dy));ctx.scale(zoom,zoom);
  if(poster)cover(data);
  else routines[t.beat](data);
  ctx.restore();
  // Warm edge light, steam and sparkles stay within the film, below the subtitles.
  if(!poster&&t.beat==='return'&&f<7)p.fade(.46*(1-f/7),()=>p.box(0,0,480,270,'#ffdda0'));
  if(stop&&Math.abs(u-.4)<.014)p.fade(.17,()=>p.box(0,0,480,270,'#ffeba0'));
  const shade=ctx.createLinearGradient(0,200,0,270);
  shade.addColorStop(0,'#180f2400');shade.addColorStop(.56,'#190f25a1');shade.addColorStop(1,'#170d22b8');
  ctx.fillStyle=shade;ctx.fillRect(0,200,480,70);
  ctx.restore();
}
