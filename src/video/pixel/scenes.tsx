import React from 'react';
import {C,px,st,cam,spin,seq,part,ease,round,slide,bounce,knock,Housing,tile,Txt,Thought,Burst,Bits,Spark,Lamp,Pup} from './art';
import {Actor,Item,Helper,type Frame} from './actors';
import {Background} from './sets';
import {NarratedScene,PagePoster} from './NarratedScene';
import {Screen,Belt,Mug,Gear,DeskLamp} from './workshop';
import {usesDiagram} from '../../shared/diagrams';
import {DiagramFrame} from '../illustration/Frame';
import {props,textWidth,type Film,type Shot,FPS} from '../../shared/pixel';

const fit=(s:string,w:number,max=10)=>Math.min(max,w/Math.max(1,textWidth(s)));
function Phrase({text,x,y,accent=C.yellow,w=100,sz=10,plain=false}:{
  text:string;x:number;y:number;accent?:string;w?:number;sz?:number;plain?:boolean}){
  const actual=fit(text,w-12,sz),width=round(textWidth(text)*actual+15);
  return <g transform={st(x,y)}>
    {!plain&&<>{tile(-width/2,-11,width,24,C.ink,4)}{tile(2-width/2,-9,width-4,18,accent,3)}</>}
    <Txt x={0} y={-1} sz={actual} c={plain?accent:C.ink} shade={plain?C.ink:undefined}>{text}</Txt>
  </g>
}
function Hint({frame}: {frame:Frame}){
  const {shot:t,f}=frame;
  return <Phrase x={160} y={21+slide(f,0,12,-22,0)} text={t.title} sz={9.5} accent={C.cream} w={185}/>;
}
function Speak({x,y,frame,right=false}:{x:number;y:number;frame:Frame;right?:boolean}){
  const {f,shot:t}=frame;
  const a=right?t.second:3;
  const text=right?t.right:t.left;
  const w=Math.min(132,Math.max(81,round(textWidth(text)*13+24)));
  const active=right||f<t.second;
  if(f<a-3)return null;
  return <g transform={st(x,y+bounce(f,a-3,4,13),.73+.27*ease(f,a-3,a+4))}>
    {tile(-w/2,-17,w,35,C.ink,5)}{tile(2-w/2,-15,w-4,30,active?C.light:'#b9bbb2',4)}
    {px(-8,14,17,7,C.ink)}{px(-6,14,13,5,active?C.light:'#b9bbb2')}{px(-4,19,8,6,C.ink)}{px(-2,19,4,4,C.paper)}
    <Txt x={0} y={0} sz={fit(text,w-13,12)} c={C.navy}>{text}</Txt>
  </g>
}
function Hook({frame,title}:{frame:Frame;title:string}){
  const {shot:t,f,g}=frame;
  const answer=f>=t.second;
  const dy=slide(f,0,14,16,0);
  return <>
    <g transform={st(0,dy)}>
      <Screen x={32} y={10} w={256} h={43} g={g} color="#b87358" bg="#2c2740">
        <Txt x={128} y={21} c={C.cream} shade="#79414a" sz={fit(title,229,15)}>{title}</Txt>
      </Screen>
    </g>
    <Actor frame={frame} x={60} y={137} s={1.82}/>
    <Helper g={g} x={262+slide(f,0,t.first+22,26,0)} y={94} s={1.48} happy={answer} talk={answer} pick={answer}/>
    <g transform={st(160,96)}>
      {tile(-42,28,84,15,C.ink,4)}{tile(-40,29,80,9,C.metal,3)}
      {px(-31,29,62,3,C.ice)}<Lamp x={27} y={34} r={2} c={answer?C.mint:C.red}/>
      <path d="M-31 29l-12-62h86L31 29" fill={answer?C.mint:C.ice} opacity=".14"/>
    </g>
    <Item x={160+knock(f,t.hit)} y={82+round(Math.sin(g/8)*2)+bounce(f,t.hit-6,6)} kind={t.prop} g={g} s={1.54} angle={slide(f,0,19,-35,0)} glow/>
    <Phrase x={160} y={113+bounce(f,t.second-3,4)} accent={answer?C.mint:C.yellow} text={answer?t.right:t.left} w={108}/>
    <Thought x={215} y={69} f={f} v={answer?'!':'?'} scale={.83}/>
    <Burst x={160} y={82} f={f-t.reveal} r={37} c={C.mint}/>
  </>;
}
function Chat({frame}:{frame:Frame}){
  const {f,g,shot:t}=frame;
  const x=slide(f,t.hit-4,t.reveal,112,212),u=part(f,t.hit-4,t.reveal);
  return <>
    <Speak x={80} y={29} frame={frame}/><Speak x={239} y={29} frame={frame} right/>
    <Actor x={75} y={138} s={1.87} frame={frame}/>
    <Helper x={242} y={92} g={g} s={1.63} pick={f>t.hit} talk={f>=t.second} happy={f>=t.reveal}/>
    <Item x={x} y={109-39*Math.sin(Math.PI*u)} g={g} s={1.04} kind={t.prop} angle={round(12*Math.sin(g/9))} glow/>
    <Burst f={f-t.reveal} x={x} y={108} r={24} c={C.mint}/>
    <Mug x={166} y={135} g={g}/>
    <DeskLamp x={12} y={136} s={.77} angle={round(Math.sin(g*.035)*3)}/>
  </>
}
function Inspect({frame}:{frame:Frame}){
  const {shot:t,f,g}=frame;
  const a=slide(f,2,t.hit,162,201),b=slide(f,t.hit-13,t.hit,85,73)+2*round(Math.cos(g/19));
  return <>
    <Actor frame={frame} x={62} y={138} s={2.13}/>
    <g transform={st(201,74)}>
      {tile(-87,-60,174,120,C.ink,5)}{tile(-84,-57,168,111,'#ba7b60',4)}{tile(-81,-53,162,104,'#f6c789',4)}
      {tile(-77,-50,154,97,C.paper,4)}
      {seq(8).map(i=><g key={i}>{px(-75,-39+i*11,150,1,'#d79b75',.5)}</g>)}
      {px(-63,-48,1,92,'#d27d69')}<Lamp x={64} y={-43} r={3} c={C.red}/>
      <Txt x={0} y={-42} sz={fit(t.title,119,9)} c={C.darkRed}>{t.title}</Txt>
    </g>
    <Item x={201} y={73} g={g} s={1.15+ease(f,2,t.hit)*.77} kind={t.prop}/>
    <g transform={st(a,b,1)}>
      <g transform={spin(-44)}>{tile(-6,23,12,49,C.ink,2)}{px(-4,26,8,42,C.copper)}{px(-3,34,3,27,C.brass)}{px(-4,36,8,3,C.yellow)}</g>
      <circle cx={0} cy={0} r={30} stroke={C.ink} strokeWidth={9} fill="#65c9d4" fillOpacity={.11}/>
      <circle cx={0} cy={0} r={30} stroke={C.gold} strokeWidth={4} fill="none"/>
      <path d="M-20 -10l9-10h11" fill="none" stroke={C.light} strokeWidth={3}/>
    </g>
    {f>t.hit-1&&<Spark x={220} y={54} f={f} s={1.4} c={C.light}/>}
    <Phrase x={186} y={122} text={f<t.second?t.left:t.right} w={122} accent={f<t.second?C.yellow:C.mint}/>
  </>
}
function Cabinet({frame}:{frame:Frame}){
  const {shot:t,f,g}=frame;
  const open=ease(f,t.first,t.hit)*ease(-f,-t.reveal-7,-t.reveal+12);
  const p=part(f,t.hit-6,t.reveal-8),done=f>=t.reveal;
  return <>
    <Actor x={48} y={137} frame={frame} s={1.74}/>
    <g transform={st(225,15)}>
      <Housing x={-61} y={0} w={122} h={119} c="#975446" lip={C.paper} shadow="#63384b" rivets/>
      {[0,2,1].map(i=><g transform={st(0,10+i*33)} key={i}>
        {tile(-49,0,98,31,C.ink,2)}
        {i===1&&<>{px(-47,1,94,26,C.navy)}{px(-43,6,86,8,C.paper)}</>}
        <g transform={st(0,i===1?round(open*19):0)}>
          {tile(-47,2,94,26,i===1?'#bd7358':'#794349',2)}
          {px(-45,3,90,2,i===1?'#f3b276':'#a96254')}
          {i!==1?<>{tile(-21,9,42,11,C.ink,2)}{px(-18,10,36,4,C.brass)}{px(-16,10,28,1,C.paper)}</>:
          <><Lamp x={-36} y={15} r={3} c={done?C.mint:C.yellow}/>
            <Txt x={4} y={15} sz={fit(t.right,66,9)} shade={C.darkRed}>{t.right}</Txt></>}
        </g>
      </g>)}
    </g>
    {p<.98&&<Item kind={t.prop} x={109+round(115*ease(p,0,1))} y={89-43*Math.sin(p*Math.PI)-9*p} g={g} s={1.24-.84*ease(p,.68,1)} glow angle={-15+19*p}/>}
    <Phrase x={99} y={29} text={t.left} accent={C.cream}/>
    <Burst x={226} y={67} f={f-t.reveal} r={42} c={C.mint}/>
    {done&&<Helper x={129} y={95} g={g} s={1.11} happy/>}
  </>
}
function Conveyor({frame}:{frame:Frame}){
  const {g,f,shot:t}=frame;
  const u=ease(f,t.hit-11,t.reveal),x=91+round(145*u);
  return <>
    <Hint frame={frame}/>
    <Gear x={110} y={123} r={21} g={g} c={C.hi}/><Gear x={212} y={123} r={21} reverse g={g}/>
    <Belt x={47} y={103} w={218} g={g+round(u*24)}/>
    <Actor x={37} y={138} s={1.24} frame={frame}/>
    <Helper x={278} y={95} g={g} pick={u>.58} happy={u===1} s={1.15}/>
    <Phrase x={78} y={51} text={t.left} accent={C.cream} w={110}/>
    <Phrase x={240} y={51} text={t.right} accent={u===1?C.mint:C.cream} w={110}/>
    <g transform={st(160,83)}>
      {tile(-31,-32,62,54,C.ink,6)}{tile(-29,-30,58,50,C.blue,5)}
      {tile(-24,-27,48,47,'#253947',5)}{px(-19,-21,38,3,C.ice)}
      {seq(5).map(i=><Lamp key={i} x={-19+i*10} y={-26} c={C.mint} on={u>(i+1)*.13} r={2}/>)}
    </g>
    <Item kind={t.prop} g={g} x={x} y={86+round(Math.sin(g*.2))} s={1.21} angle={u*360} glow={u>.35}/>
    {u>.21&&u<.74&&<g opacity={.6}>{[143,153,166,176].map(x=><g key={x}>{px(x,66,2,35,C.mint)}</g>)}</g>}
    <Burst f={f-t.reveal} r={33} x={233} y={78} c={C.mint}/>
  </>
}
function Compare({frame}:{frame:Frame}){
  const {shot:t,f,g}=frame;
  const after=f>=t.second;
  return <>
    {px(0,0,158,180,'#491f32',after?.46:.18)}{px(162,0,160,180,C.lake,after?.15:.55)}
    {px(158,0,4,180,C.ink)}{px(159,0,1,180,C.metal)}
    <Phrase x={79} y={31} text={t.left} accent={C.pink} w={132} sz={12}/>
    <Phrase x={239} y={31} text={t.right} accent={after?C.mint:'#acbfc1'} w={132} sz={12}/>
    <Actor frame={frame} x={55} y={137} s={1.54}/>
    <Helper x={266} y={92+bounce(f,t.reveal,6)} s={1.56} g={g} pick={after} happy={after}/>
    <Item kind={t.prop} x={118} y={85+slide(f,t.hit,t.second,0,29)} angle={-5+slide(f,t.hit,t.second,0,46)} s={1.14} g={g}/>
    <Item kind={t.prop} x={201} y={110-slide(f,t.second-2,t.reveal,0,29)} s={1.15} g={g} glow={after}/>
    {after?<><Burst f={f-t.reveal} r={27} x={198} y={80} c={C.mint}/><Spark f={f} x={230} y={57}/></>:
      <Thought x={94} y={57} f={f} v="?" scale={.8}/>}
    <g transform={st(160,65)}>
      {tile(-14,-14,28,28,C.ink,6)}{tile(-12,-12,24,24,C.lapis,6)}
      <Bits v="VS" s={1.35} x={0} y={-1} c={C.yellow}/>
    </g>
    {px(after?162:0,0,158,3,after?C.mint:C.gold)}
  </>
}
function Search({frame}:{frame:Frame}){
  const {shot:t,f,g}=frame;
  const target=(Object.keys(props) as Shot['prop'][]).indexOf(t.prop);
  const done=f>=t.reveal;
  const selected=done?2:Math.floor(f/9)%4;
  const cx=slide(f,t.first,t.reveal,54,192);
  return <>
    <Housing x={27} y={14} w={266} h={91} c="#3f4b64" lip="#ac8993" rivets/>
    <Screen x={39} y={25} w={242} h={62} bg="#172b37" g={g}>
      {seq(4).map(i=>{
        const icon=i===2?t.prop:choice[(target+1+i*3)%choice.length];
        const active=i===selected;
        return <g key={i} transform={st(34+58*i,31)}>
          {tile(-23,-21,46,43,active?(done?C.mint:C.yellow):C.teal,3)}
          {tile(-21,-19,42,39,active?'#345963':'#233a48',3)}
          <Item x={0} y={active?bounce(f,t.reveal,3):0} g={g} kind={icon} s={1.15} glow={active&&done}/>
        </g>
      })}
    </Screen>
    <g transform={st(cx,57)}>
      <g transform={spin(-32)}>{tile(-5,18,10,32,C.ink,2)}{px(-3,20,6,27,C.brass)}{px(-3,22,6,5,C.yellow)}</g>
      <circle r={24} fill="#87dffc" fillOpacity={.09} stroke={done?C.mint:C.cream} strokeWidth={3}/>
    </g>
    <Burst x={190} y={56} f={f-t.reveal} r={32} c={C.mint}/>
    <Actor frame={frame} x={45} y={140} s={1.05}/>
    <Helper x={272} y={115} s={1.01} g={g} happy={done}/>
    <Phrase x={154} y={119} text={f<t.second?t.left:t.right} w={143} accent={done?C.mint:C.cream} sz={11}/>
  </>
}
const choice=Object.keys(props) as Shot['prop'][];
function Pathway({frame}:{frame:Frame}){
  const {shot:t,f,g}=frame;
  const u=ease(f,t.first,t.reveal),x=57+round(u*200),y=108-round(38*u);
  return <>
    <Hint frame={frame}/>
    <path d="M45 109H113V88H182V67H269" fill="none" stroke={C.ink} strokeWidth={14}/>
    <path d="M45 109H113V88H182V67H269" fill="none" stroke={C.mint} strokeDasharray="4 5" strokeDashoffset={-round(g/2)} strokeWidth={4}/>
    {[[57,109],[113,88],[182,67],[257,67]].map(([xx,yy],i)=><g transform={st(xx,yy)} key={i}>
      {tile(-14,-12,28,24,C.ink,5)}{tile(-12,-10,24,20,x>=xx?C.mint:C.blue,4)}<Bits v={String(i+1)} x={0} y={0} c={C.ink} s={1.8}/>
    </g>)}
    <Phrase x={58} y={133} text={t.left} w={108}/>
    <Phrase x={254} y={98} text={t.right} accent={C.mint} w={110}/>
    <Item x={x} y={y-34-round(Math.abs(Math.sin(u*Math.PI*3))*13)} kind={t.prop} g={g} s={1.02} glow/>
    <Actor x={129+round(65*u)} y={140} s={.97} frame={frame}/>
    <Helper x={272} y={127} g={g} happy={u===1} s={.69}/>
    <Burst x={255} y={65} f={f-t.reveal} r={36} c={C.yellow}/>
  </>
}
function Discovery({frame}:{frame:Frame}){
  const {shot:t,f,g}=frame;
  const open=ease(f,t.second-7,t.reveal);
  return <>
    <Actor frame={frame} x={56} y={137} s={1.73}/>
    <Helper x={264} y={91} s={1.48} g={g} happy={open>.6} pick/>
    <g transform={st(160+knock(f,t.hit),116)}>
      {tile(-46,-22,92,43,C.ink,5)}{tile(-43,-19,86,37,C.copper,4)}
      {px(-40,1,80,4,C.brass)}{px(-40,7,80,5,C.darkRed)}
      {px(-37,-10,6,26,C.gold)}{px(32,-10,6,26,C.gold)}
      {tile(-41,-20,82,13,C.ink,4)}{tile(-39,-19,78,11,C.yellow,4)}
      <g transform={st(-43,-15)+' '+spin(-open*36)}>
        {tile(-3,-20,94,24,C.ink,5)}{tile(0,-17,88,18,C.brass,4)}
        {px(3,-16,80,3,C.gold)}{px(7,-16,7,16,C.yellow)}{px(71,-16,7,16,C.yellow)}
      </g>
      <Lamp x={0} y={4} r={6} c={open>.7?C.mint:C.yellow}/>
    </g>
    {open>0&&<>
      {seq(12).map(i=><g key={i} transform={st(160,68)+' '+spin(i*30+Math.floor(g/3))}>
        <path fill="#ffe089" opacity={.21*open} d="M0 8l-7 62h14z"/>
      </g>)}
      <Item x={160} y={95-round(34*open)+round(2*Math.sin(g*.18))} s={.55+1.42*open} g={g} kind={t.prop} glow/>
      <Burst x={160} y={61} f={f-t.reveal} r={68} count={24}/>
    </>}
    {open<.1&&<Thought x={159} y={58} f={f} scale={1.1}/>}
    <Phrase x={160} y={19} text={f<t.second?t.left:t.right} w={180} sz={12} accent={open>.1?C.mint:C.yellow}/>
  </>
}
function Wrap({frame}:{frame:Frame}){
  const {shot:t,f,g}=frame;
  const ready=f>t.second;
  return <>
    <Screen x={76} y={13} w={168} h={99} bg="#193138" g={g} color="#528884">
      <Phrase x={84} y={22} text={t.title} w={144} plain sz={12} accent={C.cream}/>
      {px(18,35,132,1,C.teal)}
      <Item g={g} x={84} y={59+bounce(f,t.hit-5,4)} kind={t.prop} s={1.23} glow/>
      <Phrase x={84} y={83} plain text={ready?t.right:t.left} sz={10.8} w={120} accent={ready?C.mint:C.yellow}/>
    </Screen>
    <Actor frame={frame} x={49} y={138} s={1.79}/>
    <Helper g={g} x={266} y={90} s={1.58} talk happy={ready} pick/>
    <Mug x={212} y={135} g={g}/>
    <Item x={128} y={124} s={.96} g={g} kind="book" angle={4}/>
    {ready&&seq(22).map(i=>{
      const tt=part(f,t.second+i*1.5,t.frames+i*.2),x=160+(i%2?-1:1)*(61+i*4+tt*13);
      return <g key={i} transform={st(x,6+tt*138)+' '+spin(tt*360+i*21)}>{px(0,0,3,5,[C.mint,C.red,C.ice,C.yellow][i%4])}</g>
    })}
    <Burst x={160} y={66} f={f-t.reveal} c={C.yellow} r={53}/>
  </>
}

const scenes={hook:Hook,chat:Chat,inspect:Inspect,store:Cabinet,route:Conveyor,compare:Compare,search:Search,map:Pathway,discover:Discovery,wrap:Wrap};

export function StoryFrame({frame,film,index,clean=false}:{frame:Frame;film:Film;index:number;clean?:boolean}){
  const {g,f,shot:t}=frame;
  const demo=(!film.visual||film.visual==='pixel')?film.demonstrations?.[index]:null;
  if(!demo&&usesDiagram(film,index))return <DiagramFrame film={film} index={index} f={f}/>;
  const Scene=scenes[t.scene];
  const u=ease(f,0,t.frames);
  const zoom=t.camera==='close'?1.063-.026*u:t.camera==='push'?1+.066*u:t.camera==='follow'?1.045:1;
  const pan=t.camera==='follow'?round((.5-u)*12):0;
  const ms=Math.round(g*1000/FPS);
  const caption=film.captions.find(c=>ms>=c.startMs&&ms<c.endMs);
  const show=!!caption;
  const text=caption?.text||' ';
  const sz=fit(text,281,10.8),w=round(sz*textWidth(text)+17);
  const curtain=ease(f,-2,7);
  return <svg width="100%" height="100%" viewBox="0 0 320 180" shapeRendering="crispEdges" style={{display:'block',background:C.ink}}>
    {demo?<NarratedScene demo={demo} frame={frame} title={index?frame.shot.title:film.title}/>:<g transform={cam(160,80,zoom,pan)}>
      <Background frame={frame}/>
      <Scene frame={frame} title={film.title}/>
    </g>}
    {!clean&&px(0,147,320,33,C.ink,.36)}
    {!clean&&show&&<g transform={st(160,160)}>
      {tile(-w/2,-11,w,22,C.abyss,3,.91)}
      <Txt x={0} y={-.5} c={C.light} sz={sz} shade={C.ink} weight={700}>{text}</Txt>
    </g>}
    {!clean&&film.shots.map((s,i)=>{
      const x=6+Math.round(s.from/film.frames*308),width=round(s.frames/film.frames*308)-1;
      const filled=round(part(g,s.from,s.from+s.frames)*width);
      return <g key={i}>{px(x,175,width,2,C.light,.23)}{px(x,175,filled,2,i===index?C.yellow:C.mint)}</g>
    })}
    {!demo&&index>0&&curtain<1&&seq(6).map(i=><g key={i}>{px(0,30*i,round(320*(1-curtain)**(3+i*.45)),30,i%2?C.teal:C.navy,.73)}</g>)}
  </svg>
}
function titleLines(title:string){
  if(textWidth(title)<=8)return [title];
  const words=Array.from(new Intl.Segmenter('zh-CN',{granularity:'word'}).segment(title),s=>s.segment);
  if(words.length===1)return [title];
  const split=words.map((_,i)=>i).slice(1).sort((a,b)=>{
    const cost=(j:number)=>Math.abs(textWidth(words.slice(0,j).join(''))-textWidth(title)*.54)
      +(/^[，。！？、,.?! ]$/.test(words[j])?5:0)+(/[A-Za-z]/.test(words[j])&&words[j-1]===' '?3:0)
      +(/^[吗了个的之完为]$/.test(words[j-1])?2:0)-(/^(需要|如何|怎么|为什么|可以|[是会有])/.test(words[j])?2.3:0)
      -(words[j-1]===' '&&!/[A-Za-z]/.test(words[j])?2:0);
    return cost(a)-cost(b);
  })[0];
  return !split?[title]:[words.slice(0,split).join('').trim(),words.slice(split).join('').trim()].filter(Boolean);
}
export function Poster({film}:{film:Film}){
  const demo=film.demonstrations?.[0];
  if((!film.visual||film.visual==='pixel')&&demo&&(demo.kind==='pages'||demo.kind==='reverse'))return <PagePoster title={film.title} page={demo}/>;
  if(usesDiagram(film,0))return <DiagramFrame film={film} index={0} f={40} poster/>;
  const frame={shot:film.shots[0],g:60,f:40};
  const lines=titleLines(film.title);
  return <svg width="100%" height="100%" viewBox="0 0 320 180" shapeRendering="crispEdges" style={{display:'block'}}>
    <Background frame={frame}/>{px(0,0,320,180,C.ink,.29)}
    <g transform={st(14,24)}>
      <Housing x={0} y={0} w={191} h={112} c="#3f4560" lip="#cca37d" shadow="#554257"/>
      <Screen x={6} y={6} w={179} h={94} g={0} bg="#11353d">
        <Bits v="PIXEL LAB" x={87} y={15} s={1.25} c={C.mint}/>
        {lines.map((s,i)=><Txt key={i} x={89} y={lines.length===1?51:39+27*i} sz={fit(s,162,22)} c={i?C.yellow:C.cream} shade="#7a4a49">{s}</Txt>)}
        {px(32,83,114,1,C.teal)}{px(66,83,46,1,C.mint)}
      </Screen>
      <Lamp x={171} y={103} c={C.red} r={2}/>
    </g>
    <Pup x={257} y={157} s={2.18} g={43} think/>
    <Helper x={237} y={41} g={20} s={1.28} happy/>
    <Item kind={frame.shot.prop} x={290} y={34} s={1.48} g={38} glow angle={12}/>
    <Spark x={279} y={72} f={22} s={1.6}/><Spark x={23} y={20} f={22} s={1.6}/>
    <Mug x={41} y={149} g={12}/>
    <g transform="translate(96 146)">
      {tile(-34,-6,98,19,C.ink,3)}<Txt x={15} y={3} sz={8} c={C.cream}>知帧  ·  像素放映室</Txt>
    </g>
  </svg>
}
