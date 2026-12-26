// Stereo, sample-accurate, deterministic synthesis. All cues are relative to the spoken timeline.
import {FPS,type Film,type Seconds} from '../../shared/pixel.ts';

const rate=24000, turn=2*Math.PI;
const clamp=(n:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
export function spokenText(s:string){
  return s.replace(/\bAI\s*智能体/gi,'智能体').replace(/\bAI\s*Agents?\b/gi,'智能体').replace(/\bAgents?\b/gi,'智能体')
    .replace(/\bAI\b/gi,'人工智能').replace(/\s+/g,' ').replace(/[「」“”《》]/gu,'').trim();
}
export function chooseSpeed(total:number,seconds:Seconds) {
  const ratio=total/seconds;
  if(!Number.isFinite(total)||total<=0)throw new Error('无效的配音长度');
  return ratio>=.77&&ratio<=.868?1:Math.round(clamp(ratio/.82,.88,1.22)*1000)/1000;
}
export function speechLevel(line:Buffer){
  let sum=0;
  if(line.length%2||line.length<.35*rate*2||line.length>26*rate*2)throw new Error('本地旁白长度异常');
  for(let k=0;k<line.length;k+=2)sum+=(line.readInt16LE(k)/32768)**2;
  const level=Math.sqrt(sum*2/line.length);
  if(level<.001||level>.62)throw new Error('旁白音量异常，请检查本机音色');
  return level;
}


// A single local recording drives the three roles. Change the pitch before
// timing the shots so the voice, mouth and caption still start together.
export function castVoice(pcm:Buffer,speaker:'dog'|'bot'|'narrator'){
  if(speaker==='narrator')return pcm;
  const step=speaker==='dog'?1.164:.965;
  const count=Math.floor((pcm.length/2-1)/step);
  const out=Buffer.alloc(count*2);
  const source=speaker==='bot'?new Float32Array(count):null;
  let low=0;
  for(let i=0;i<count;i++){
    const k=Math.floor(i*step),frac=i*step-k;
    const dry=(1-frac)*pcm.readInt16LE(k*2)+frac*pcm.readInt16LE(k*2+2);
    let value=dry;
    if(source){
      // Two crossfaded 32 ms delay taps add a higher voice without extending the line.
      source[i]=dry;
      low+=.031*(dry-low);
      const phase=i*8.4/rate%1;
      let high=0;
      for(let tap=0;tap<2;tap++){
        const p=(phase+.5*tap)%1;
        const t=i-94-768*(1-p),j=Math.floor(t);
        if(j>=0)high+=((1+j-t)*source[j]+(t-j)*source[j+1])*(.5-.5*Math.cos(turn*p));
      }
      value=(dry-.41*low)*(.74+.46*Math.sin(turn*51*i/rate))+.59*high+.16*(source[i-194]??0);
    }
    out.writeInt16LE(Math.round(clamp(value,-32500,32500)),2*i);
  }
  return out;
}

export function lipSync(pcm:Buffer){
  const window=rate/FPS;
  const energy=Array.from({length:Math.ceil(pcm.length/2/window)},(_,k)=>{
    let power=0;
    for(let j=k*window;j<(k+1)*window&&j<pcm.length/2;j++)power+=(pcm.readInt16LE(j*2)/32768)**2;
    return Math.sqrt(power/window);
  });
  const peak=Math.max(.001,...energy);
  return energy.map(energy=>Math.round(4*clamp(energy/peak*1.4)));
}

export function mix(film:Film,lines:Buffer[]){
  const starts=film.speechStarts??film.shots.flatMap(s=>s.lines.map((_,i)=>s.from+(i?s.second:s.first)));
  if(lines.length!==starts.length)throw new Error('口播条数和分镜不符');
  const length=film.frames*rate/FPS;
  const l=new Float32Array(length),r=new Float32Array(length),vo=new Float32Array(length);
  const duck=new Float32Array(length);
  const sample=(time:number)=>Math.round(time*rate);
  let seed=7927;
  const noise=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1};
  function add(t:number,d:number,gain:number,pan:number,value:(s:number,x:number)=>number){
    const a=sample(t),n=sample(d);
    const gl=gain*Math.sqrt(1-pan),gr=gain*Math.sqrt(1+pan);
    for(let i=0;i<n&&i+a<length;i++){
      if(i+a<0)continue;
      const v=value(i/rate,i/n)*Math.min(1,i/48,(n-i)/96);
      l[i+a]+=v*gl;r[i+a]+=v*gr;
    }
  }
  const freq=(n:number)=>440*2**((n-69)/12);
  function pluck(t:number,n:number,d:number,amp:number,pan:number,timbre='bell'){
    const w=turn*freq(n);
    add(t,d,amp,pan,(s,x)=>{
      const p=w*s;
      if(timbre==='low')return (Math.sin(p)+.29*Math.sin(2*p)+.15*Math.sin(3*p))*Math.min(1,s*60)*(1-x)**1.8;
      if(timbre==='felt')return (Math.sin(p)+.23*Math.sin(2*p+.5)+.10*Math.sin(3*p))*Math.min(1,s*33)*(1-x)**2;
      const wave=Math.sin(p)+.20*Math.sin(p*3)+.12*Math.sin(p*5);
      return (wave+.26*Math.sin(2.006*p)*Math.exp(-13*s))*(1-x)**3;
    });
  }
  function pip(t:number,from:number,to:number,d:number,gain:number,pan:number){
    add(t,d,gain,pan,(s,x)=>Math.sin(turn*s*(from+(to-from)*x/2))*(1-x)**1.6);
  }
  function rustle(t:number,d:number,gain:number,pan:number){
    let low=0,last=0;
    add(t,d,gain,pan,(_,x)=>{
      const raw=noise();low+=.18*(raw-low);last+=.72*(raw-last);
      return (last-low)*Math.sin(x*Math.PI);
    });
  }

  // A 96 bpm miniature for soft keys, round bass, brushed ticks and a tiny pulse lead.
  const harmony=[
    [38,57,61,64,66],[42,57,61,64,69],[43,59,62,66,69],[45,57,62,64,71],
    [35,54,57,62,66],[40,55,59,62,66],[43,57,59,62,66],[45,55,61,64,69],
  ];
  const beats=length/rate/.625;
  const bars=Math.round(beats/4);
  for(let b=0;b<bars;b++){
    const end=b===bars-1,t=b*2.5;
    const [bass,...chord]=harmony[end?0:b===bars-2?7:b%8];
    const direction=b%2?1:-1;
    for(const [i,key] of chord.entries()){
      pluck(t+.018*i,key,end?2.5:1.8,.015,(i-1.5)*.32,'felt');
      if(!end&&i<3)pluck(t+1.56+.021*i,key,.89,.010,(1-i)*.45,'felt');
    }
    pluck(t,bass,1.16,.039,0,'low');
    if(!end){
      pluck(t+1.25,bass+(b%2?7:12),.85,.028,0,'low');
      for(let j=0;j<4;j++){
        if(!(j%2))pip(t+.625*j,101,41,.2,.029,0);
        else rustle(t+.625*j,.064,.024,-.09);
        rustle(t+.625*j+.336,.031,.010,.28);
      }
      const arpeggio=[[1,3,0],[1,2,3],[2,0,1],[3,1,0]][b%4];
      [0,.623,1.882].forEach((offset,i)=>{
        if((i===1&&b%3===1)||(i===0&&b%3===2))return;
        pluck(t+offset,chord[arpeggio[i]]+12,.61,i===0?.012:.008,direction*(.25+i*.14));
      });
    }else{
      [69,74,78,81,86].forEach((n,i)=>pluck(t+.39+i*.175,n,1.27,.023,(i-2)*.22));
    }
  }
  let previous=0;
  for(const [i,shot] of film.shots.entries()){
    const base=shot.from/FPS,hit=base+shot.hit/FPS,reveal=base+shot.reveal/FPS;
    const side=i%2?.54:-.54;
    // Small noises follow the on-screen event, not an absolute edit time.
    if(shot.stage){
      const t=(ratio:number)=>base+shot.frames*ratio/FPS;
      const ping=(at:number,amp:number,pan:number)=>{
        for(const [i,f] of [1120,1648,3021].entries()){
          add(at,.33,amp/(i+1),pan,(s,x)=>Math.sin(turn*f*s)*(1-x)**5);
        }
      };
      switch(shot.stage.beat){
        case 'order':
          ping(t(.012),.033,-.5);ping(t(.055),.02,-.24);
          rustle(t(.09),.24,.043,-.25);
          pip(t(.55),474,196,.12,.049,-.32);
          pip(t(.65),343,137,.12,.047,-.23);
          break;
        case 'save':
          rustle(t(.04),.19,.042,.12);
          pip(base+.018,905,1510,.067,.029,.26);
          pip(base+.099,1240,1880,.069,.024,.26);
          for(let k=0;k<6;k++)rustle(t(.20+k*.053),.082,.032,k%2?.20:-.08);
          pip(t(.60),226,84,.09,.077,.11);
          pluck(t(.63),83,.38,.044,.01);pluck(t(.68),88,.48,.034,.11);
          break;
        case 'return':
          rustle(base-.11,.26,.061,.4);
          pip(t(.04),1870,2890,.083,.015,-.65);
          pip(t(.08),2000,3100,.084,.011,-.51);
          rustle(t(.51),.21,.042,.21);
          pip(t(.69),776,1296,.095,.028,.24);
          ping(t(.76),.028,.34);
          break;
        case 'stop':{
          // A little stovetop hiss, then a stereo brake and the herb caught in midair.
          rustle(base,shot.frames/FPS,.017,.51);
          rustle(t(.16),.42,.064,-.4);
          pip(t(.21),296,1025,.34,.045,-.28);
          pip(t(.315),972,238,.22,.04,.08);
          pip(t(.396),185,50,.19,.13,.14);ping(t(.415),.04,.12);
          rustle(t(.65),.17,.055,.12);
          break;
        }
        case 'serve':
          rustle(t(.08),.56,.042,.15);
          pip(t(.36),155,58,.14,.084,-.23);ping(t(.357),.051,-.21);
          pluck(t(.60),81,.32,.036,-.15);
          pluck(t(.67),85,.48,.032,.19);
          break;
        case 'taste':
          ping(t(.035),.028,.14);
          for(let k=0;k<5;k++){
            rustle(t(.26+k*.038),.156,.038,-.2);
            pip(t(.26+k*.038),387+k*30,678,.098,.014,-.1);
          }
          pip(t(.58),289,93,.14,.037,-.22);
          pluck(t(.805),86,.51,.032,.17);pluck(t(.836),90,.53,.032,.31);
          break;
      }
    }else{
      if(i>0)rustle(base-.095,.21,.021,side);
      if(shot.action==='walk'||shot.scene==='route'){
        for(let j=0;j<4;j++)pip(base+.1+j*.178,165+j%2*16,82,.09,.045,side*(1-.34*j));
      }
      if(shot.scene==='store'||shot.action==='write'){
        for(let j=0;j<3;j++)rustle(hit+j*.093,.081,.045,-side);
        pip(reveal,315,136,.19,.047,.16);
      }else if(shot.scene==='search'||shot.scene==='map'){
        for(let j=0;j<3;j++)pip(hit-.46+j*.23,452+j*96,607+j*111,.096,.022,.36*(j-1));
      }else{
        pip(hit,shot.mood==='surprise'?926:467,shot.action==='press'?226:837,.105,.024,side);
      }
      const keys=harmony[Math.floor(reveal/2.5)%8];
      pluck(reveal,keys[2]+12,.32,.033,-side);
      if(['discover','hook','wrap','compare','chat'].includes(shot.scene))
        pluck(reveal+.105,keys[4]+12,.49,.026,.16);
    }
  }
  // Keep each performance intact even while the image and captions change.
  for(const [i,pcm] of lines.entries()){
      const start=sample(starts[i]/FPS),n=pcm.length/2;
      const gain=clamp(.109/speechLevel(pcm),.22,10);
      if(start<previous||start+n>length)throw new Error('配音越过时间轴');
      previous=start+n;
      for(let j=0;j<n;j++)
        vo[start+j]=pcm.readInt16LE(2*j)/32768*gain*Math.min(1,j/130,(n-j)/170);
      for(let j=-2640;j<n+4080;j++){
        const k=start+j;
        if(k>=0&&k<length)duck[k]=Math.max(duck[k],Math.min(1,1+j/2640,1+(n-j)/4080));
      }
  }
  const pcm=Buffer.alloc(length*4);
  for(let i=0;i<length;i++){
    const bed=1.14-.62*duck[i];
    const fade=Math.min(1,i/650,(length-i)/11300);
    const limit=(v:number)=>Math.round(30500*Math.tanh((vo[i]+v*bed)*1.2)*fade);
    pcm.writeInt16LE(limit(l[i]),4*i);pcm.writeInt16LE(limit(r[i]),4*i+2);
  }
  return pcm;
}
