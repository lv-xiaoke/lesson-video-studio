import type {Beat} from '../../../shared/pixel';
import type {Stage} from '../../../shared/noodle';
import {ink,white,vanilla,mint,coral,wave,type Brush} from './paint';
import {ease,elbow,phase,up,pt,between,grip,handOff,service,type P} from './motion';
import {puppy,paw,sleeve,bot,arm,glove,chef} from './cast';
import {bowl,menu,counter,steam,ticket,garnish,strike} from './props';

export type Cue={p:Brush;t:Stage;shot:Beat;u:number;f:number;g:number;talk:number};
function alert(p:Brush,x:number,y:number,u:number,hot=false){
  if(u<=0||u>=1)return;
  const color=hot?coral:'#ffce48';
  const k=Math.min(1,5*u,6*(1-u))*(1+.16*Math.sin(2*Math.PI*u));
  p.at(x,y,k,()=>{
    p.poly([-6,-22,6,-22,3,-4,-3,-4],color,2);
    p.panel(-4,0,9,9,color,2,2);
    p.line([-3,-19,-2,-14],2,white);
  },.19);
}
function energy(p:Brush,x:number,y:number,t:number,strong=false){
  const d=Math.sin(Math.PI*phase(t,0,1));
  if(d<=0)return;
  for(let j=0;j<10;j++){
    const a=Math.PI*j/5+t*.21;
    const c=Math.cos(a),s=Math.sin(a),r=20+31*t;
    const len=d*(strong?23:12)*(j%2?.64:1.07);
    p.line([x+c*r,y+s*r,x+c*(r+len),y+s*(r+len)],j%2?2:4,j%2?white:'#ffca4d');
  }
}
function idleArm(p:Brush,x:number,y:number,f:number,side=1){
  const w=pt(x+side*(56+2*wave(f*.031)),y+62+3*wave(f*.044));
  arm(p,pt(x+side*29,y+43),w,side*.63);
  glove(p,w,false,.94,side*.32);
}

export function order({p,t,u,g,talk}:Cue){
  const turn=up(u,.38,.87),shake=wave((u-.33)*3.9)*turn;
  const x=119+8*ease(u,0,.32)-6*up(u,.52,.72),y=108+1.6*wave(g/32)+2*turn;
  const rx=359+42*(1-ease(u,0,.19))+2*wave(g/57),ry=94+4*wave(g/40)+5*up(u,.47,.63);
  const menuY=146+90*(1-ease(u,0,.193)),mx=235;
  const point=up(u,.18,.76);
  const offer=pt(mx+62,menuY+9);
  const asking=u>.40&&u<.77;
  const hand=pt(x+43+point*12,y+62-point*24);
  const left=pt(x-42-turn*8,y+68-turn*41);
  puppy(p,{x,y,s:1.04,f:g,look:.82+shake*.63,face:asking?'no':'normal',mouth:talk,tilt:-.05+shake*.125});
  arm(p,pt(rx-31,ry+48),offer,-.8);
  bot(p,{x:rx,y:ry,s:1,f:g,face:u>.766?'smile':'normal',mouth:0,look:-1,tilt:-.052+.061*turn});
  idleArm(p,rx,ry,g);
  counter(p,false,g);
  p.fade(.47,()=>p.oval(mx,193,72,6,'#602034'));
  sleeve(p,pt(x-33,y+53),left);
  paw(p,left,1,false,-.21+shake*.44);
  menu(p,t,mx,menuY,1.12,ease(u,.53,.70));
  glove(p,offer,false,.94,-.32,true);
  const isPoint=t.move==='point';
  if(!isPoint){hand.x-=10*turn;hand.y-=19*turn}
  sleeve(p,pt(x+31,y+52),hand);
  paw(p,hand,1,isPoint&&point>.38,-.08+shake*.32);
  if(asking){
    for(const j of [-1,1]){
      p.fade(turn,()=>{
        p.line([x+66*j,y-41,x+75*j,y-49],3,'#ffe981');
        p.line([x+68*j,y-26,x+83*j,y-29],3,white);
      });
    }
  }
  if(u>.55)energy(p,mx-28,menuY-6,phase(u,.55,.74));
  p.sparkle(rx+29,ry-35,5*up(u,.74,.94));
}

export function save({p,t,u,g,talk}:Cue){
  const x=342-13*ease(u,0,.22),y=93+3*wave(g/42)+8*up(u,.25,.45);
  const px=146,py=117+132*(1-ease(u,-.069,.151))-3*up(u,.6,.68);
  const swipe=ease(u,.17,.475);
  const isPen=t.move==='write',isPress=!isPen&&u>=.43;
  const strokeEnd=pt(px-21+93*swipe,py+17+6*wave(u*19));
  const end=between(strokeEnd,pt(px+80,py+29),ease(u,.47,.64));
  const press=pt(px+86*ease(u,.618,.756),py+51-42*(1-up(u,.47,.73)));
  const hand=isPress?pt(press.x+7,press.y-37):pt(end.x+40,end.y-17);
  const hold=pt(x+68,y+76+2*wave(g/29));
  bot(p,{x,y,s:1.29,tilt:-.09+.17*ease(u,.53,.77),look:-.86,face:u>.60?'smile':'normal',mouth:talk,f:g});
  counter(p,false,g);
  // The far hand stays at the counter while the near hand writes.
  arm(p,pt(x+43,y+54),hold,.42,1.18);
  ticket(p,t,px,py,1.02,u,-.049);
  glove(p,hold,false,1.15,.11);
  arm(p,pt(x-38,y+56),hand,-.97,1.15);
  if(isPress){
    p.at(press.x,press.y,1,()=>{
      p.panel(-44,-14,87,15,'#db7e39',4);p.panel(-8,-35,16,24,'#b83e30');
      p.panel(-17,-45,35,19,'#ec5e3c');p.box(-12,-42,17,4,vanilla);
    });
  }else{
    const other=pt(end.x+65,end.y-29);
    p.shaft(end,other,8,'#e17b23','#ffe56c');
    p.poly([end.x-4,end.y+3,end.x+4,end.y-7,end.x+9,end.y+1],'#fff5ca',2);
    p.slot(end.x-4,end.y+2,4,4,1,ink);p.panel(other.x-5,other.y-6,12,12,'#ef6051');
  }
  glove(p,hand,false,1.31,-.42,true);
  if(u>.6){
    energy(p,px,py+51,phase(u,.6,.78));
    p.sparkle(px+53,py+31,8*up(u,.58,.86));
    p.sparkle(px-47,py+64,6*up(u,.65,.91),vanilla);
    p.sparkle(x+49,y-42,6*up(u,.65,.92),mint);
  }
}

function calendar(p:Brush,u:number){
  const y=36-72*(1-ease(u,0,.114))-83*ease(u,.358,.48)+5*up(u,.108,.182);
  p.at(232,y,1,()=>{
    p.panel(-43,-21,86,46,'#ae3828',6,3);
    p.slot(-40,-8,80,30,3,white);
    p.label('第二天',0,8,19,'#5c2b34');
    for(let n=-2;n<=2;n++)p.panel(n*15-2,-24,6,11,'#dfdbbc',1,1);
    p.box(-33,-16,65,2,'#ff8665');
  },-.045);
}

export function again({p,t,u,g,talk}:Cue){
  const x=123-152*(1-ease(u,-.06,.153)),y=110+2*wave(g*.03)-9*up(u,.1,.267);
  const rx=362+5*wave(g*.018)+211*ease(u,.848,1.01),ry=95+3*wave(g*.032)-9*up(u,.76,.91);
  const waveHi=up(u,.165,.593),tap=t.move==='tap';
  const knock=up(u,.22,.32)+up(u,.35,.45);
  const a=pt(x-39,y+71),b=tap?pt(x+53,y+69-23*knock):
    pt(x+64+wave(u*5.4)*waveHi*8,y+69-78*waveHi);
  const note=pt(rx-50,260-101*ease(u,.390,.630));
  const read=u>.456&&u<.78;
  const recall=u>.647;
  puppy(p,{x,y,s:1.02,f:g,face:u<.28?'smile':'normal',mouth:talk,look:1,tilt:.04+waveHi*.09});
  bot(p,{x:rx,y:ry,s:1.02,look:recall?.5:-1,nod:read?6:0,f:g,face:recall?'smile':'normal',mouth:0,
    tilt:read?-.13:recall?.11:-.05});
  counter(p,true,g);
  sleeve(p,pt(x-31,y+52),a);paw(p,a);
  sleeve(p,pt(x+33,y+48),b);paw(p,b,1.06,false,wave(u*6)*waveHi*.62);
  if(u<.46)calendar(p,u);
  if(u<.43){
    idleArm(p,rx,ry,g,-1);idleArm(p,rx,ry,g);
  }else{
    const l=pt(note.x-35,note.y+21),r=pt(note.x+39,note.y+15);
    arm(p,pt(rx-33,ry+44),l,-.75);arm(p,pt(rx+33,ry+46),r,.87);
    ticket(p,t,note.x,note.y,.485,.999,.083);
    glove(p,l,false,.82);glove(p,r,false,.82,-.2,true);
  }
  if(recall){
    const k=ease(u,.647,.72)*(1-ease(u,.83,.91));
    if(k>.02)p.at(231,89,Math.max(k,.08),()=>{
      p.panel(-43,-39,86,73,'#fff4d0',10,3);
      p.poly([38,5,56,17,38,17],white,3);p.box(38,8,5,8,white);
      garnish(p,t.garnish,0,1,.92);strike(p,0,-2,28);
      p.sparkle(-38,-33,5);p.sparkle(39,28,5,mint);
    });
  }
  if(u>.89){
    for(let j=0;j<9;j++)p.box(244+(j*43)%117,78+j*11,45+12*Math.sin(j),j%2?1:2,'#fff1ae');
  }
}

function droplets(p:Brush,x:number,y:number,g:number){
  p.at(x,y+3*wave(g*.05),.9,()=>{
    p.poly([1,-12,9,1,9,7,5,11,-4,11,-9,6,-8,0],'#50d8ec',2);
    p.box(-5,2,3,4,'#fffacd');
  });
}

export function rescue({p,t,u,g,talk}:Cue){
  const {robot:r,palm,pinch,leaf,landed,enter}=handOff(u,t.move==='dash'?'dash':'brake');
  const shock=up(u,.35,.53);
  const cx=356+20*shock,cy=106-4*shock+2*wave(g*.029);
  const from=pt(cx-36,cy+46);
  chef(p,cx,cy,g,u>.318&&u<.806,-.06+.2*shock);
  const far=pt(cx+46,cy+76-25*shock);
  sleeve(p,pt(cx+39,cy+53),far,1,'#d9aa7e',white);
  const cookHand=pt(pinch.x+14,pinch.y-1);
  const mid=elbow(from,cookHand,-.95);
  p.shaft(from,mid,24,'#cab1a4','#ffefcd');
  p.shaft(mid,cookHand,21,'#cca38c','#ffefcd');
  p.oval(mid.x,mid.y,13,13,ink);p.oval(mid.x,mid.y,10,10,'#f4d9af');
  for(let j=0;j<3;j++){
    const start=.2+.025*j;
    if(u>start&&u<.41)p.fade(up(u,start,.41)*.89,()=>{
      for(let k=0;k<3;k++){
        const y=29+k*59+j*10;
        p.box(4,y,Math.max(2,r.x+6-j*16),2+k%2,j%2?'#a8fee6':'#fff4b5');
      }
    });
  }
  bot(p,{x:r.x,y:r.y,s:1.04,look:1,tilt:.16*(1-enter)-.17*shock,face:u<.72?'alert':'normal',f:g,mouth:talk});
  arm(p,pt(r.x-33,r.y+41),pt(r.x-66,r.y+42),-.58);
  glove(p,pt(r.x-66,r.y+42),false,.92,-.45);
  counter(p,false,g,true);
  p.oval(245,199,68,8,'#653336');p.oval(245,197,51,5,'#3d1c2c');
  bowl(p,t.soup,245,197,1,g);p.fade(.68,()=>steam(p,246,136,g,.85));
  paw(p,far,1.03);
  paw(p,cookHand,.88,u>.37&&u<.68,.30,true);
  const palmBase=pt(palm.x-7,palm.y+12);
  arm(p,pt(r.x+30,r.y+43),palmBase,1,1.17);
  glove(p,palmBase,true,1.1,0);
  if(u>.289&&u<.4){
    p.fade(up(u,.28,.4),()=>{
      for(let j=0;j<3;j++)p.box(leaf.x-6+6*j,leaf.y-32,2,15-j*2,white);
    });
  }
  const angle=landed?-.18*up(u,.4,.57):-.6+.92*ease(u,.12,.4);
  garnish(p,t.garnish,leaf.x,leaf.y-9,1.02,angle);
  if(landed){
    energy(p,leaf.x,leaf.y-7,phase(u,.39,.595),true);
    p.sparkle(leaf.x+29,leaf.y-18,7*up(u,.48,.71));
    alert(p,211,47,phase(u,.391,.624),true);
    if(u<.77)droplets(p,cx+54,cy+10,g);
  }
  if(u>.61){
    const k=ease(u,.61,.69)*(1-ease(u,.898,1));
    p.at(225,55,Math.max(.01,k),()=>{
      p.panel(-42,-37,83,73,white,11,3);
      p.poly([-34,25,-47,40,-21,33],white,2);p.box(-32,24,12,9,white);
      garnish(p,t.garnish,0,3,.94);strike(p,0,1,28);
    });
  }
}

export function serve({p,t,u,g,talk}:Cue){
  const {robot:r,bowl:b,hand}=service(u,t.move==='slide'?'slide':'carry');
  const jump=up(u,.463,.64),dy=106+5*up(u,.24,.438)-12*jump+wave(g*.03)*2;
  const x=123+12*ease(u,.255,.60);
  puppy(p,{x,y:dy,s:1.03,f:g,look:u<.43?1:.53,face:u<.36?'normal':u<.74?'wow':'smile',
    mouth:talk,tilt:.11*up(u,.2,.55)-.11*jump});
  bot(p,{x:r.x,y:r.y,s:1.04,look:-1,face:u>.38?'smile':'normal',f:g,mouth:0,tilt:-.09*up(u,.14,.54)+.04});
  const other=between(pt(b.x+1,b.y-1),pt(r.x+53,r.y+54-24*up(u,.64,.88)),ease(u,.22,.47));
  counter(p,true,g);
  arm(p,pt(r.x+34,r.y+43),other,-.7);
  arm(p,pt(r.x-30,r.y+44),hand,-1);
  p.oval(b.x,200,64,7,'#8b4327');
  p.oval(b.x,199,48,5,'#622936');
  const a=pt(x-38-6*jump,176-24*jump),d=pt(x+53,177-12*jump);
  sleeve(p,pt(x-35,dy+53),a);paw(p,a);
  paw(p,d);
  glove(p,other,u<.25,1,.32);
  bowl(p,t.soup,b.x,b.y,1,g);steam(p,b.x,b.y-57,g,.78);
  glove(p,hand,false,1.03,-.33,true);
  alert(p,x+67,dy-46,phase(u,.33,.8));
  for(const [dx,yy,i] of [[-70,121,0],[53,117,1],[73,149,2],[5,137,3]]){
    p.sparkle(b.x+dx,yy,up(u,.46+i*.052,.77+i*.054)*6,'#fff4a6');
  }
}

export function taste({p,t,u,g}:Cue){
  const {head,tips,paw:hand,lift,eat,down}=grip(u,t.move==='bite'?'bite':'slurp');
  const rx=366-9*ease(u,.12,.57),ry=100+5*wave(g*.024);
  const chewing=u>.53&&u<.808;
  const happy=u>=.808;
  const hx=head.x,hy=head.y;
  puppy(p,{x:hx,y:hy,s:1.07,look:.91,face:happy?'smile':chewing?'chew':u<.28?'normal':'smile',
    f:g,tilt:.022*wave(g*.027),mouth:happy?2:u>.24&&u<.53?Math.round(2+wave(g*.08)):0});
  bot(p,{x:rx,y:ry,s:.9,look:-1,f:g,face:happy?'smile':u>.47?'wink':'normal',mouth:0,
    tilt:-.145+.087*wave(g*.024),nod:5*up(u,.54,.69)});
  const l=pt(rx-39,ry+52),r=pt(rx+46,ry+41-22*up(u,.58,.966));
  arm(p,pt(rx-23,ry+38),l,-.39,.87);arm(p,pt(rx+29,ry+41),r,.88,.88);
  glove(p,l,false,.88);glove(p,r,false,.87,-.19);
  counter(p,true,g);
  p.oval(159,210,85,8,'#8c422a');p.oval(159,207,60,6,'#532134');
  const left=pt(hx-59,187-8*up(u,.6,.8));
  sleeve(p,pt(hx-38,hy+59),left,1.03);paw(p,left,1.11);
  sleeve(p,pt(hx+39,hy+61),hand,1.14);
  bowl(p,t.soup,159,207,1.04,g,eat);
  p.fade(.38,()=>steam(p,127,143,g,.65));
  if(lift>.024&&eat<.992){
    const mouth=pt(hx+10,hy+27);
    const end=between(pt(171,162),mouth,eat);
    for(let j=-1;j<=1;j++){
      const points:number[]=[];
      for(let k=0;k<=24;k++){
        const v=k/24,p=between(tips,end,v);
        const droop=up(v,0,1)*(5+14*up(u,.23,.51));
        points.push(p.x+j*4+Math.sin(v*10+g*.24+j)*1.7,p.y+droop);
      }
      p.line(points,4,'#8e4520');p.line(points,2,'#ffdd57');
    }
    if(u>.245){
      const start=between(tips,mouth,1-ease(u,.244,.31));
      for(let i=-1;i<=1;i++){
        const path=[start.x+i*3,start.y,mouth.x+i*2,mouth.y-1];
        p.line(path,4,'#ad6421');p.line(path,2,'#ffe06a');
      }
    }
  }
  for(const j of [-1,1]){
    const end=pt(hand.x+23,hand.y-9+j*(4+down*3));
    const a=pt(tips.x,tips.y+j*(1+down*3));
    p.shaft(a,end,3,'#942f25','#ffb454');
  }
  paw(p,hand,1.07,false,-.31);
  if(u>.52){
    const q=phase(u,.52,.87);
    p.heart(283+5*wave(q),78-32*q,Math.min(1,6*q)*1.73);
    p.sparkle(257,49,6*up(u,.56,.79),vanilla);p.sparkle(301,35,5*up(u,.7,.98));
  }
  if(happy)p.sparkle(hx-68,hy-34,9*up(u,.78,1),'#ffdf71');
}
export const routines={order,save,return:again,stop:rescue,serve,taste};
