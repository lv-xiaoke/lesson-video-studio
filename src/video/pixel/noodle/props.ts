import type {Stage} from '../../../shared/noodle';
import {ink,white,wave,type Brush} from './paint';
import {ease,up} from './motion';

export function garnish(p:Brush,food:Stage['garnish'],x:number,y:number,size:number,a=0){
  const {at,oval,line,poly,box}=p;
  at(x,y,size,()=>{
    if(food==='辣椒'){
      poly([-3,-12,7,-11,10,-4,10,6,4,13,-7,17,-12,17,-1,8,1,2,-6,-6],'#ea2d38',2);
      line([-3,-5,2,0,2,7],3,'#ff9963');
      poly([-6,-9,-4,-15,3,-16,7,-13,7,-9,2,-11,0,-8],'#7ccb42',2);
      line([1,-15,0,-20,4,-23],3,'#74ac40');
    }else if(food==='葱花'){
      for(const [u,v] of [[-6,-8],[5,-15],[0,2],[-9,6],[9,-1],[5,10]]){
        oval(u,v,7,6,'#12493b');oval(u,v-1,6,4,'#98d235');oval(u,v-1,3,2,'#41773c');
      }
    }else{
      // Three scalloped leaves and the cut stems remain legible even on the order ticket.
      for(const [u,v,rot] of [[-10,-4,-.65],[11,-6,.74],[1,-14,.03]]){
        line([-1,15,u,v],5,'#114535');line([-1,14,u,v],2,'#aede51');
        at(u,v,1,()=>{
          poly([-2,7,-9,5,-10,0,-6,-1,-10,-6,-7,-10,-3,-8,-4,-13,1,-15,5,-13,5,-7,9,-9,12,-5,9,0,6,1,9,3,5,7],'#289d47',2,'#103e37');
          poly([-3,1,-7,-6,-3,-4,0,-12,3,-10,3,-3,8,-5,4,1,1,4],'#86d637');
          line([0,6,0,-6],2,'#ddf26a');box(-6,-8,3,2,'#ccf66b');
        },rot);
      }
      box(-3,14,5,2,'#daef78');
    }
  },a);
}
export function strike(p:Brush,x:number,y:number,r:number,growth=1){
  const {line}=p;
  const pts:number[]=[];
  for(let k=0;k<=Math.round(growth*44);k++){
    const rad=-2.36+k*Math.PI*2/44;
    pts.push(x+r*Math.cos(rad),y+r*Math.sin(rad));
  }
  line(pts,5,'#a82838');line(pts,3,'#ff4d39');
  const end=(growth*2-1)*r*.72;
  const slash=[x-r*.72,y-r*.72,x+end,y+end];
  if(growth>.02){line(slash,6,'#fff4c7');line(slash,4,'#ed3638')}
}

export function steam(p:Brush,x:number,y:number,frame:number,s=1){
  const {line,at,fade}=p;
  at(x,y,s,()=>{
    for(let i=0;i<4;i++){
      const u=((frame*1.05+i*12)%47)/47;
      const pts:number[]=[];
      for(let j=0;j<17;j++){
        pts.push((i-1.5)*14+wave((u+j*.031)*1.17+i)*4,-u*35-j);
      }
      fade(.61*Math.sin(u*Math.PI),()=>{
        line(pts,4,'#ffe4ba');line(pts,2,'#ffffee');
      });
    }
  });
}

// Origin is the base, allowing the bowl to sit on the table or travel with a hand.
export function bowl(p:Brush,soup:Stage['soup'],x:number,y:number,s:number,f:number,eaten=0){
  const {at,oval,poly,line,box,slot}=p;
  at(x,y,s,()=>{
    slot(-24,-8,48,9,3,ink);box(-20,-5,40,3,'#ae5543');
    poly([-54,-44,54,-44,51,-32,45,-20,33,-10,18,-5,-18,-5,-33,-10,-45,-20,-51,-32],'#872736',3);
    poly([-51,-40,51,-40,46,-28,37,-19,16,-11,-17,-11,-34,-17,-46,-26],'#ed4932');
    poly([-50,-39,-32,-34,-27,-23,-17,-12,-34,-18,-43,-25],'#ff8750');
    line([-43,-24,-29,-18,-12,-15,16,-15,30,-18,42,-24],2,'#ffe6a6');
    for(let i=-3;i<=3;i++){
      const a=i*11,b=-23-Math.round(i*i*.58);
      line([a-3,b,a-3,b+3,a+3,b+3,a+3,b],2,'#ffca70');
    }
    oval(0,-43,56,15,ink);oval(0,-44,53,13,'#fff0bf');
    oval(0,-44,49,10,'#753338');oval(0,-42,48,9,'#c15e26');
    oval(0,-41,43,7,'#f49f23');
    for(let i=0;i<10;i++){
      const d=(i-4)*6;
      const top=-46+Math.round(eaten*4)+Math.abs(i-4)*.9;
      line([d-5,-38,d-8,top,d-6,top-2,d,top-3,d+4,top,d+3,-39],4,'#a74c21');
      line([d-5,-38,d-8,top,d-6,top-2,d,top-3,d+4,top,d+3,-39],2,'#ffdf68');
      box(d-5,top-4,5,2,'#fff1ac');
    }
    if(soup==='牛肉面'){
      for(const dx of [-36,-21]){
        poly([dx-6,-45,dx,-55,dx+14,-52,dx+16,-44,dx+10,-41,dx-3,-41],'#9c4327',2,'#6c2a24');
        line([dx-3,-47,dx+1,-51,dx+11,-50],3,'#ef9b58');
        box(dx+3,-46,6,2,'#c1582f');
      }
    }
    for(const dx of soup==='鸡蛋面'?[-27,25]:[24]){
      oval(dx,-48,15,10,'#974525');oval(dx,-49,14,9,white);
      oval(dx,-49,8,7,'#f08b21');oval(dx,-51,7,5,'#ffbf21');box(dx-4,-54,6,3,'#ffe982');
    }
    line([-48,-39,-32,-34,-18,-33,17,-33,32,-34,47,-39],2,'#fff8d3');
    line([-42,-33,-24,-30,-8,-29,10,-29,27,-31,42,-34],2,'#ffcb81');
    box(-43,-30,4,3,'#fffcbe');box(-37,-26,3,2,'#ffd88b');
    for(let j=0;j<3;j++)box(34+j*3,-42+Math.round(wave(f*.027+j)*2),2,1,'#ffe797');
  });
}
export function menu(p:Brush,t:Stage,x:number,y:number,s:number,mark:number){
  const {at,box,panel,label,line}=p;
  at(x,y,s,()=>{
    panel(-57,-36,114,76,'#7a2836',5,3);panel(-54,-34,108,72,'#dc7540',4,2);
    box(-49,-30,47,62,'#ffecb8');box(2,-30,47,62,'#fff3c9');box(-2,-30,5,62,'#d89650');
    box(-49,28,47,4,'#eca448');box(2,28,47,4,'#eca448');
    bowl(p,t.soup,25,6,.37,0);
    label(t.soup,25,18,12,'#6b3437');
    garnish(p,t.garnish,-25,-4,.62);
    label(t.garnish,-25,18,13,'#713935');
    line([-43,-24,-8,-24],2,'#af5337');line([8,-24,43,-24],2,'#af5337');
    if(mark>.01)strike(p,-25,-6,17,mark);
  });
}

export function ticket(p:Brush,t:Stage,x:number,y:number,s:number,q:number,angle=0){
  const {at,box,panel,label,oval,line,c,fade}=p;
  at(x,y,s,()=>{
    panel(-83,-89,167,179,'#1f605b',8,4);panel(-79,-85,159,171,'#82bb8a',6,2);
    panel(-74,-80,149,161,'#d99550',5,2);
    panel(-74,-82,147,158,'#ffefc0',4,2,'#593439');
    box(-71,-79,141,14,'#f3c984');
    for(let i=-3;i<=3;i++){
      oval(18*i,-71,4,4,'#a35135');
      panel(18*i-3,-95,7,26,'#a3c6b7',2,1);
      box(18*i-1,-93,2,12,'#f4fbd0');
    }
    // Small portrait on the order slip.
    p.poly([-59,-29,-59,-54,-50,-47,-36,-47,-28,-54,-28,-30,-33,-25,-53,-25],'#f09b49',2);
    p.poly([-57,-32,-48,-33,-44,-39,-39,-33,-30,-32,-32,-27,-54,-27],white);
    box(-52,-40,3,5,ink);box(-38,-40,3,5,ink);box(-46,-34,5,3,ink);
    label(t.soup,21,-39,22,'#6a3837');
    line([-61,-16,59,-16],2,'#c18350');
    for(let i=0;i<12;i++)box(-58+i*10,39,6,2,'#c68f61');
    garnish(p,t.garnish,-42,13,.78);
    c.save();c.beginPath();c.rect(-21,-13,94*ease(q,.175,.475),48);c.clip();
    label('不加'+t.garnish,21,13,21,'#ae3432');c.restore();
    if(q>.46)strike(p,-42,10,20,ease(q,.46,.58));
    if(q>.57){
      const u=ease(q,.57,.64);
      fade(u,()=>at(0,54,1+.25*up(q,.57,.69),()=>{
        panel(-34,-11,68,25,'#e4e7aa',2,2,'#287c65');
        label('已记住',0,2,15,'#257462');
      },-.06));
    }
  },angle);
}

export function counter(p:Brush,sun:boolean,f:number,kitchen=false){
  const {box,poly,line,at,panel,oval,fade}=p;
  box(0,170,480,100,ink);
  box(0,173,480,37,sun?'#df9552':'#bd6335');
  box(0,173,480,3,sun?'#ffe4a2':'#ffbc69');
  for(let i=0;i<27;i++){
    const x=(i*129+23)%468,y=178+(i*11)%30;
    box(x,y,11+(33*i)%45,1,i%2?'#9a4a3088':'#ffe39499');
  }
  for(const y of [180,192,204]){box(0,y,480,1,'#a35131');box(0,y+1,480,1,'#ffd274')}
  poly([40,173,73,173,54,210,12,210],'#ffe49831');
  if(sun)poly([330,173,428,173,358,210,236,210],'#ffdc8050');
  box(0,208,480,4,'#ffb15a');box(0,212,480,5,'#813330');
  box(0,217,480,53,'#521f2b');box(0,219,480,2,'#bb6041');
  box(0,222,480,37,'#703037');box(0,225,480,2,'#a74934');
  for(let i=0;i<23;i++)box((i*47)%478,228+i%8*3,11+(i*13)%39,2,i%3?'#5a2534':'#8d3f38');
  box(0,258,480,12,'#39192a');box(0,259,480,2,'#8f4035');
  // Counter props live in front of the cast. Keep the silhouette simple.
  at(30,191,1,()=>{
    oval(1,0,22,4,'#682c29');
    for(let i=0;i<7;i++){
      const dx=-9+i*3;
      line([dx,-24,dx*1.65,-45-(i*7%13)],4,ink);
      line([dx,-24,dx*1.65,-45-(i*7%13)],2,i%2?'#ed9d39':'#f0be6b');
    }
    panel(-15,-30,31,31,'#934538',4,2);
    box(-12,-27,4,23,'#de8351');box(-6,-26,2,24,'#ba634a');
    box(-13,-18,27,3,'#ebba69');box(-12,-12,25,2,'#d58b46');
  });
  at(442,190,.92,()=>{
    oval(3,1,28,5,'#79352b');
    panel(1,-38,25,39,'#b83627');panel(4,-43,19,8,'#ffcc6e',2);
    box(4,-29,19,16,'#f9d790');box(6,-27,4,10,'#fff1cc');
    panel(-22,-27,24,29,kitchen?'#cb6737':'#698e95');
    line([-19,-22,-19,-9],3,'#ffe3a6');
    if(!kitchen){oval(-10,-25,11,4,ink);oval(-10,-25,9,2,'#72443e');fade(.65,()=>steam(p,-10,-28,f,.43))}
  });
}
