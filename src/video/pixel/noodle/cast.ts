import {ink,white,vanilla,mint,wave,type Brush} from './paint';
import {elbow,pt,type P} from './motion';

type Face='normal'|'no'|'smile'|'wow'|'chew'|'alert'|'wink';
export type CastPose={x:number;y:number;s:number;face:Face;mouth:number;look:number;f:number;tilt?:number;nod?:number};
const cream='#fff1cb',fur='#ed893b',chestnut='#993c2b',rose='#f3877d';

export function puppy(p:Brush,pose:CastPose){
  const {x,y,s,f,face,mouth,look,tilt=0,nod=0}=pose;
  const {at,poly,line,box,oval,panel,slot}=p;
  const blink=f%94>=90,grin=face==='smile'||face==='chew';
  at(x,y,s,()=>{
    // Torso, cross-body strap and a brass buckle. The little white tail wags behind the chair.
    at(-37,79,1,()=>{
      poly([4,9,-17,8,-32,-2,-34,-16,-29,-24,-17,-20,-16,-10,-9,-7,4,-7],fur,4);
      poly([-34,-15,-29,-22,-19,-19,-18,-12,-24,-13,-29,-7],cream);
    },.3*Math.sin(f*.5));
    poly([-43,96,-41,57,-29,36,-13,24,25,32,41,46,48,101],'#218276',4);
    poly([-38,91,-36,56,-26,44,-11,51,-18,78,-16,90],'#5bcda4');
    poly([-21,43,7,62,29,43,22,35],cream,3);
    line([-30,42,11,75,23,94],13,ink);line([-30,42,11,75,23,94],7,'#714335');
    panel(1,64,15,13,'#c68131',2,2);box(4,67,9,5,'#ffda69');
    // Cheeks and ears turn independently from the chest.
    at(0,nod,1,()=>{
      for(const dir of [-1,1]){
        at(32*dir,-22,dir<0?1.03:.94,()=>{
          poly([-20,4,-16,-22,-12,-35,-9,-46,-3,-49,4,-46,14,-34,25,-14,26,4],chestnut,4);
          poly([-16,2,-12,-22,-7,-42,-1,-46,8,-36,23,-12,23,4],fur);
          poly([-10,-1,-8,-22,-5,-36,-1,-35,15,-8,12,0],'#954139');
          poly([-6,-4,-4,-28,7,-12,4,-12,7,-5],'#ffae88');
          line([-13,-20,-8,-40,-4,-44],2,'#ffcc70');
        },dir*(.16+wave(f*.031+.2*dir)*.047)+(face==='no'?.17*dir:0),dir>0);
      }
      const extra=face==='chew'?3+Math.round(wave(f*.09)*2):0;
      poly([-51,-27,-31,-31,-22,-34,24,-34,39,-28,50,-27,56,-8,63,5,58,6,63+extra,14,
        59+extra,24,46+extra,35,32,41,11,44,-21,43,-41,37,-57-extra,28,-65-extra,17,-59,9,-63,8,-56,-5],fur,4);
      poly([-51,-25,-31,-29,-17,-32,19,-32,38,-27,48,-25,52,-15,36,-21,-14,-25,-37,-20,-54,-8],'#ffba56');
      poly([-60,7,-47,1,-51,12,-21,33,-37,35,-55,25,-62,17,-56,12],chestnut);
      poly([54,-6,58,6,55,10,60,16,46,34,29,38,38,21],'#be5024');
      const dx=look*6;
      at(dx,0,1,()=>{
        poly([-10,-30,1,-32,7,-31,8,-18,15,-5,17,10,35,19,-25,19,-15,6,-9,-9,-6,-25],cream);
        poly([-7,-27,-1,-31,5,-30,3,-21,-3,-14],white);
      });
      poly([-57-extra,11,-38,15,-30,13,-19,8,-10,7,5,9,18,7,32,13,48,15,56+extra,12,59+extra,18,52,26,42,33,28,39,3,42,-24,40,-40,35,-55-extra,26,-61-extra,17],cream);
      poly([-58,19,-41,30,-19,35,18,36,46,30,53,24,45,32,28,39,4,42,-23,40,-44,34,-54,27],'#ffc687');
      for(const d of [-1,1]){
        const ex=dx+26*d,ey=-2+Math.abs(look)*.5;
        at(ex,ey,1,()=>{
          if(grin||blink||(face==='wink'&&d<0)){
            line([-8,4,-4,-1,3,-1,8,4],4,ink);
          }else if(face==='no'){
            line([-6*d,-5,4*d,0,-6*d,5],4,ink);
          }else{
            const big=face==='wow'||face==='alert';
            oval(0,0,big?11:8,big?13:11,ink);
            oval(look*1.5,2,big?9:6,big?10:8,'#482338');
            oval(look*2,-1,5,7,'#19182b');
            box(-4,5,7,3,'#c1773f');
            if(big)p.sparkle(1,0,6,'#ffce45');
            else {box(-4,-7,5,5,'#fffde2');box(2,0,3,3,'#fff9be')}
          }
          if(!grin)line([-5,-16,0,-18,5,-18],4,cream);
          oval(14*d,17,9,4,rose);
          box(14*d-3,15,3,3,'#ffb690');
        });
      }
      at(look*10,0,1,()=>{
        poly([-8,9,-5,6,5,6,9,9,6,14,1,17,-5,15],ink,1);
        box(-4,8,6,2,'#70535a');
        const h=mouth>0?Math.min(14,3+mouth*3):0;
        if(h>0||face==='wow'){
          const n=h||6;
          oval(0,22+n/2,face==='wow'?6:10,n*.53+2,ink);
          oval(0,24+n*.63,face==='wow'?3:7,n*.38,'#df5c58');
          if(n>7)box(-4,24+Math.floor(n*.46),7,2,'#ffaba1');
        }else if(face==='chew'){
          oval(0,24,3+Math.abs(wave(f*.08))*4,3,'#622d35');
          line([-20,24,-16,27],2,'#cf8259');
        }else{
          line([-13,19,-9,22,-5,22,0,18,4,22,9,22,12,19],3,ink);
        }
        line([0,15,0,19],2,ink);
      });
    },tilt);
  });
}

export function paw(p:Brush,pos:P,s=1,point=false,angle=0,mirror=false){
  p.at(pos.x,pos.y,s,()=>{
    p.oval(0,0,15,13,ink);p.oval(0,0,12,10,'#edaa65');
    p.oval(-1,-2,11,8,cream);
    if(point){
      p.panel(5,-11,20,11,cream,4,3);p.box(1,-8,11,7,cream);
    }
    p.box(-6,1,2,5,'#d89066');p.box(1,1,2,6,'#d89066');
  },angle,mirror);
}
export function sleeve(p:Brush,shoulder:P,hand:P,s=1,col='#299385',lit='#71d8b5'){
  p.shaft(shoulder,hand,Math.round(18*s),col,lit);
  const mid=pt(shoulder.x*.3+hand.x*.7,shoulder.y*.3+hand.y*.7);
  p.oval(mid.x,mid.y,12*s,11*s,ink);p.oval(mid.x,mid.y,10*s,9*s,col);
  p.box(mid.x-6*s,mid.y-6*s,10*s,4*s,lit);
}

export function arm(p:Brush,from:P,to:P,bend:number,size=1){
  const {oval,shaft,box}=p;
  const joint=elbow(from,to,bend),thick=Math.round(10*size);
  shaft(from,joint,thick,'#426476','#7ea8ad');
  shaft(joint,to,thick+1,'#6b939e','#daefdb');
  oval(joint.x,joint.y,10*size,10*size,ink);
  oval(joint.x,joint.y,7*size,7*size,'#466978');
  oval(joint.x,joint.y,4*size,4*size,'#bbe0d2');box(joint.x-2,joint.y-3,3,3,white);
}
export function glove(p:Brush,v:P,spread=false,s=1,a=0,flip=false){
  const {at,panel,slot,box}=p;
  at(v.x,v.y,s,()=>{
    if(spread){
      panel(-21,-5,43,15,'#7e99a0',6,3);
      panel(-15,-4,31,15,'#50878e',4,2);
      slot(-16,-3,32,8,3,'#a7cdca');box(-14,-3,28,3,white);
      panel(-23,-13,10,17,white,3,2);
      panel(13,-10,10,14,vanilla,3,2);
      box(-6,6,11,2,mint);
    }else{
      panel(-13,-13,26,27,'#638694',6,3);
      slot(-10,-10,20,16,4,'#b9dcd0');slot(-8,-10,13,8,2,white);
      panel(4,-7,12,13,'#cee5d5',3,2);
      box(-8,7,12,3,'#41818f');box(-7,7,7,2,mint);
    }
  },a,flip);
}

export function bot(p:Brush,pose:CastPose){
  const {x,y,s,face,mouth,look,f,tilt=0,nod=0}=pose;
  const {at,line,box,panel,slot,glow,oval}=p;
  const warn=face==='alert',blink=f%106>=101;
  const led=warn?'#ffab49':mint;
  at(x,y,s,()=>{
    panel(-23,67,46,16,'#34596b',4,3);
    slot(-14,80,28,6,2,'#12a39e');
    const fuel=6+Math.round(3*wave(f*.093));
    slot(-11,84,22,fuel,2,'#43efdc');box(-6,85,12,fuel+1,white);
    glow(0,86,22,mint,.35);
    panel(-35,29,70,47,'#61939f',11,4);
    slot(-31,35,62,30,9,'#bedacf');slot(-30,36,58,25,8,white);
    panel(-19,47,38,16,'#24415b',4,2);
    for(let i=0;i<4;i++)box(-14+8*i,52,5,6,(i+Math.floor(f/5))%4?led:'#2e837c');
    for(const k of [-1,1])panel(k*32-8,44,16,22,'#799999',5,3);
    at(0,nod,1,()=>{
      const antenna=6*wave(f*.027)+look*4;
      line([0,-30,antenna,-51],6,ink);line([0,-35,antenna,-51],2,'#a1ddd5');
      oval(antenna,-54,8,8,ink);oval(antenna,-54,6,6,'#e86736');
      slot(antenna-4,-59,8,7,3,'#ffd051');box(antenna-3,-59,4,3,white);
      glow(antenna,-53,19,'#ffa22a',.3+.1*wave(f*.05));
      for(const k of [-1,1]){
        panel(k*59-11,-14,22,37,'#3f7184',6,4);
        slot(k*61-6,-10,12,23,4,'#80afb2');
        box(k*63-2,-8,4,14,'#dde9cf');
      }
      panel(-60,-37,120,78,'#497687',15,4);
      slot(-56,-33,112,67,13,'#c0ddd3');
      slot(-55,-33,109,60,14,'#fff3ce');
      line([-40,-30,-17,-30],3,'#fffdea');line([22,-29,38,-29,47,-20],3,'#ffca7c');
      at(look*5,2,1,()=>{
        panel(-49,-25,98,54,'#153247',11,4);
        slot(-44,-20,88,40,9,'#102032');
        line([-37,-13,-32,-17,-17,-17],2,'#264054');
        for(let j=0;j<8;j++)box(-42,j*4-12,84,1,'#193c4a55');
        const eye=23;
        for(const k of [-1,1]){
          const ex=eye*k+3*look;
          if(warn){
            line([ex-k*9,-6,ex+k*5,-12],5,led);slot(ex-4,-4,9,11,2,led);
          }else if(blink||face==='smile'||(face==='wink'&&k>0)){
            line([ex-8,2,ex-3,-4,ex+2,-4,ex+8,2],4,led);
          }else if(face==='wow'){
            oval(ex,-2,9,12,led);oval(ex,-2,5,8,'#14344b');
          }else{
            slot(ex-5,-10,11,17,3,led);box(ex-3,-9,5,4,white);
          }
          glow(ex,-2,15,led,.14);
          box(ex+k*7-4,11,8,3,warn?'#f37a3e':'#478e91');
          box(ex+k*7-1,11,4,3,warn?'#fb9b4e':'#93d2bc');
        }
        if(mouth>0){
          for(let i=-2;i<=2;i++){
            const h=Math.max(2,3+(mouth*2-Math.abs(i)*2)+Math.round(2*wave(f*.07+i)));
            box(look*3+i*4-1,12-h/2,3,h,led);
          }
        }else if(warn||face==='wow')slot(look*3-4,7,8,10,2,led);
        else line([-8+look*3,9,-4+look*3,14,3+look*3,14,8+look*3,9],3,led);
      });
      box(-20,34,33,2,'#6b9b9a');box(22,34,7,2,'#f7ae4e');
    },tilt);
  });
}

export function chef(p:Brush,x:number,y:number,f:number,alert:boolean,tilt:number){
  const {at,line,box,oval,slot,panel,poly}=p;
  at(x,y,1,()=>{
    panel(-47,23,94,76,'#a4bec1',12,4);
    slot(-43,26,85,65,8,'#fff1d0');box(-13,45,3,35,'#dea474');
    for(let i=0;i<2;i++)for(const k of [-1,1])oval(-9+k*14,56+16*i,3,3,ink);
    poly([-36,39,-7,68,-3,51,21,60,15,43,-10,32],'#c9362b',3);
    at(0,0,1,()=>{
      // Calico chef. The toque bobs on the recoil.
      poly([-52,-7,-54,-46,-49,-53,-25,-36,28,-36,49,-48,54,-45,51,-9,60,3,58,21,40,38,
        24,43,-23,43,-47,34,-58,18,-59,1],'#ffedc6',4);
      poly([-49,-17,-51,-44,-45,-44,-28,-33,-16,-31,-17,-12,-28,0,-36,11,-55,10,-56,1],'#e18a42');
      poly([12,-33,32,-32,46,-41,49,-41,47,-10,55,4,45,12,35,2,17,-7],'#4b3d4d');
      poly([-48,-44,-33,-31,-46,-26],'#cc6258');poly([35,-31,47,-40,45,-26],'#de7863');
      for(const k of [-1,1]){
        const ex=24*k-7;
        if(alert){oval(ex,-3,9,12,ink);oval(ex,-3,7,10,white);oval(ex-3,-2,4,6,ink)}
        else if(f%79>70)line([ex-6,-2,ex+6,-2],4,ink);
        else {oval(ex,-1,6,9,ink);box(ex-4,-7,4,4,white)}
        line([ex-6,-19-Number(alert)*3,ex+5,-17],4,ink);
        oval(33*k-4,14,8,4,'#efa071');
        for(let j=0;j<2;j++)line([k*42,11+j*6,k*66,6+j*15],2,ink);
      }
      poly([-14,6,-3,6,-9,12],'#bf5750',2);
      if(alert){oval(-9,22,6,8,ink);box(-12,24,6,3,'#ea6551')}
      else line([-20,15,-13,17,-9,13,-5,17,3,15],3,ink);
      at(0,alert?-2:0,1,()=>{
        for(const col of [ink,'#fff7d7']){
          const r=col===ink?3:0;
          for(const [dx,dy,s] of [[-27,-55,19],[0,-63,23],[25,-55,20]])oval(dx,dy,s+r,s+r-4,col);
        }
        box(-34,-55,69,19,white);
        for(const xx of [-19,3,20])line([xx,-57,xx-1,-41],3,'#eac197');
        panel(-35,-46,70,17,'#f7e2bf',4,3);
        box(-31,-42,57,4,'#fffce8');box(20,-39,6,5,'#c53a38');
      });
    },tilt);
  });
}
