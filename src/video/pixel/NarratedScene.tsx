import React,{useId} from 'react';
import type {Demonstration,PageDemo,QuantityDemo,StepDemo} from '../../shared/demonstration';
import {textWidth} from '../../shared/pixel';
import {C,px,st,spin,seq,part,ease,round,slide,bounce,knock,tile,Txt,Thought,Burst,Bits,Spark,Pup,Desk,Room,Check} from './art';
import {Transfer} from './Transfer';
import {Helper,Item,type Frame} from './actors';
import {night as n,PageBook} from './PageBook';

const fit=(t:string,w:number,max=14)=>Math.min(max,w/Math.max(1,textWidth(t)));
const numeral=(value:number,w:number,max:number)=>Math.min(max,w/(String(value).length*6-1));
type PageProps={d:PageDemo;frame:Frame;title:string};

function Night({g,close=false,shade=.52}:{g:number;close?:boolean;shade?:number}){
  const id='night'+useId().replace(/[^a-zA-Z0-9]/g,'');
  return <>
    <defs>
      <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0%" stopColor={n.dark} stopOpacity=".04"/>
        <stop offset="30%" stopColor={n.dark} stopOpacity=".04"/>
        <stop offset="62%" stopColor={n.dark} stopOpacity=".78"/>
        <stop offset="100%" stopColor={n.dark} stopOpacity=".94"/>
      </linearGradient>
      <linearGradient id={id+'b'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="60%" stopColor={n.dark} stopOpacity="0"/>
        <stop offset="100%" stopColor={n.dark} stopOpacity=".96"/>
      </linearGradient>
    </defs>
    <g transform={close?st(-56,-24,1.46):undefined}><Room frame={g}/></g>
    {px(0,0,320,180,close?'url(#'+id+')':n.dark,close?1:shade)}
    {px(0,0,320,180,'url(#'+id+'b)')}
  </>
}

function Host({g,think=false,jump=0,mood='',open=false}:{g:number;think?:boolean;jump?:number;mood?:string;open?:boolean}){
  return <g transform={st(-56,-24,1.46)}>
    <Pup x={86} y={113} s={1.05} g={g} think={think} mood={mood} jump={jump}/>
    <Desk frame={g} open={open}/>
  </g>
}

function Heading({title,x=160,y=20,w=280,sz=15}:{title:string;x?:number;y?:number;w?:number;sz?:number}){
  return <Txt x={x} y={y} sz={fit(title,w,sz)} c={n.gold} shade={n.dark}>{title}</Txt>
}

function Bubble({x,y,w,h,accent,children}:{x:number;y:number;w:number;h:number;accent:string;children:React.ReactNode}){
  return <g transform={st(x,y)}>
    {tile(-2,0,w+4,h+4,n.dark,3,.9)}{tile(0,0,w,h,n.edge,2)}{tile(1,1,w-2,h-2,n.slate,2)}
    {px(3,0,w-6,1,accent)}{px(8,9,3,3,accent)}
    {children}
  </g>
}

function Question({d,frame:{f,g},title}:PageProps){
  const reversed=d.kind==='reverse';
  const speak=reversed?d.finish:d.first,turn=reversed?0:d.second,limit=reversed?d.first:d.finish;
  const flipping=part(f,turn,Math.max(turn+8,limit-3)),shift=ease(f,turn,turn+14);
  const fading=ease(f,turn-5,turn+5);
  const answer=ease(f,speak-5,speak+4),impact=f-d.finish;
  const wrong=d.claim>d.last;
  const face=d.source==='AI'?'AI 的回答':'收到的回答';
  return <>
    <Night g={g} close/>
    <Host g={g} think={f<speak} jump={bounce(f,d.finish,5)} mood={impact>=0&&wrong?'surprise':''} open={f>turn+3}/>
    {impact>=0&&wrong?<Thought x={112} y={61} v="!" f={impact} scale={.86}/>:f<speak&&<Thought x={112} y={63} f={f} scale={.75}/>}
    <Heading title={title} x={220} y={19} w={181} sz={14}/>
    {!reversed&&fading<1&&<g opacity={(1-fading)*ease(f,2,15)} transform={st(0,round(8*(1-ease(f,2,15))-shift*14))}>
      <Bubble x={143} y={39} w={158} h={40} accent={n.mint}>
        <Txt x={15} y={10} c={n.mint} sz={7.4} align="start">提问</Txt>
        <Txt x={10} y={26} c={n.pale} sz={11} align="start">这句话在哪一页？</Txt>
      </Bubble>
    </g>}
    <g opacity={reversed?1:ease(f,speak-26,speak-14)}
      transform={st(154,round(90-56*shift)+bounce(f,speak,3))}>
      <Bubble x={0} y={0} w={144} h={47-17*shift} accent={n.red}>
        <Txt x={15} y={10} c={n.red} sz={7.4} align="start">{face}</Txt>
        {answer<1&&seq(3).map(i=><g key={i} opacity={.55+.43*Math.sin(f*.23-i)}>{px(80+i*10,15-6*shift,5,5,n.pale)}</g>)}
        <g opacity={answer} transform={st(78+15*shift,29-14*shift)}>
          <Bits v={String(d.claim)} x={0} y={0} s={numeral(d.claim,49,2.8-.75*shift)} c={n.gold} shade={n.dark}/>
          <Txt x={-32} y={1} c={n.pale} sz={10}>第</Txt><Txt x={32} y={1} c={n.pale} sz={10}>页</Txt>
        </g>
      </Bubble>
    </g>
    {shift>0&&<g opacity={ease(shift,.52,.97)} transform={st(0,(1-shift)*33)}>
      <PageBook x={220} y={105} s={.89} page={f>=limit-3?d.last:undefined} flip={flipping}/>
      {f>=limit&&<Spark x={274} y={94} f={f-limit+15}/>}
    </g>}
    <Burst x={256} y={108} f={f-limit} r={22} c={C.gold} count={8}/>
  </>
}

function Pencil({x,y,f}:{x:number;y:number;f:number}){
  return <g transform={st(x,y)+' '+spin(33+Math.sin(f*.8)*5)}>
    <path d="M0 0L-4-8V-37H4V-8Z" fill="#ffd394" stroke={n.ink} strokeWidth="2"/>
    {px(-3,-34,6,25,'#ea9345')}{px(-2,-33,2,24,C.yellow)}
    {px(-3,-37,6,5,n.red)}{px(-3,-32,6,3,n.pale)}
    <path d="M-2-4H2L0 0Z" fill="#382535"/>
  </g>
}

function Fill({d,frame:{f,g,shot}}:PageProps){
  const stroke=Math.min(21,Math.max(4,round((shot.frames-d.finish)*.57)));
  const write=ease(f,d.finish,d.finish+stroke),target=String(d.claim);
  const show=part(f,6,21);
  return <>
    <Night g={g} shade={.41}/>
    <g transform={st(88,12)}>
      {tile(0,3,219,111,n.dark,4)}{tile(0,0,219,110,'#9c5c48',4)}{px(2,2,215,103,'#dda16b')}
      {px(5,5,209,97,'#152a35')}{px(7,8,205,93,'#194044')}
      {seq(6).map(i=><g key={i}>{px(14,15+i*14,190,1,'#538576',.13)}</g>)}
      <Txt x={109} y={23} sz={fit(shot.title,163,14)} c={n.gold} shade="#142d34">{shot.title}</Txt>
      {px(36,36,147,1,'#62978b',.64)}
      <g opacity={show}>
        <Txt x={21} y={60} sz={13} align="start" c="#ffefca">这句话在第</Txt>
        {px(94,73,60*ease(f,d.first,d.second),2,'#ffeab5')}
        <Txt x={164} y={60} sz={13} align="start" c="#ffefca">页。</Txt>
        {write>0&&<g transform={spin(-4,124,58)}>
          {Array.from(target).map((v,i)=>{
            const width=Math.min(21,54/target.length),a=ease(write,i/target.length,(i+1)/target.length);
            return <g key={i} opacity={a}><Bits v={v} x={124+(i-(target.length-1)/2)*width} y={57} s={width/6} c={n.gold}/></g>
          })}
        </g>}
        {write<1?<g opacity={ease(f,d.second-10,d.second)}><Pencil x={107+write*33} y={69+(write>0?Math.sin(f*.9)*3:0)} f={f}/></g>:
          <g opacity={ease(f,d.finish+stroke,d.finish+stroke+Math.max(2,stroke*.4))}><Bits v="?" x={152} y={46} s={1.6} c={n.red}/>
            <Txt x={109} y={89} c={n.mint} sz={9}>顺着前面的词填空</Txt></g>}
      </g>
      {px(165,98,16,3,n.pale)}{px(189,98,11,3,n.gold)}{px(0,104,219,2,'#fac587')}
    </g>
    <Pup x={49} y={143} g={g} s={1.7} side={show>.5} think={show<.5} writing={write>0&&write<1}/>
    <g transform={st(50,40+bounce(f,d.first))}>
      {tile(-20,-19,40,37,n.dark,6)}{tile(-18,-17,36,33,'#34364b',5)}
      <Item x={0} y={-2} s={.9} g={g} kind="book"/>
      <g opacity={ease(f,d.first,d.first+6)}><Check x={12} y={9} c={n.red} fail s={1.25}/></g>
    </g>
    {px(0,124,85,28,'#573444')}{px(0,124,85,5,'#d99162')}{px(0,130,85,4,'#926055')}
    <path d="M45 119h26l9 9H49z" fill="#ffe9b5" stroke={n.ink} strokeWidth={1.4}/>
    {px(55,122,14,1,'#9b6757')}{px(57,125,10,1,'#9b6757')}
  </>
}

function Predict({d,frame:{f,g,shot}}:PageProps){
  const duration=Math.min(19,Math.max(4,round((shot.frames-d.finish)*.58)));
  const typed=ease(f,d.finish,d.finish+duration);
  const number=String(d.claim),block=ease(f,d.second-3,d.second+8);
  const cells=[{x:15,w:73,t:'这句话'},{x:94,w:32,t:'在'},{x:132,w:32,t:'第'},{x:170,w:78,t:number},{x:254,w:38,t:'页'}];
  return <>
    <Night g={g} shade={.77}/>
    <Heading title="预测接下来的文字" sz={15}/>
    <g transform={st(6,42)}>
      {cells.map(({x,w},i)=><g key={i} opacity={.38}>{tile(x,0,w,36,n.slate,3)}{px(x+7,29,w-14,1,n.edge)}</g>)}
      {cells.map(({x,w,t},i)=>{
        const cue=i<3?d.first-24+i*11:i===3?d.first+7:d.finish+duration;
        const enter=ease(f,cue-8,cue+3),active=i===3;
        const shown=active?t.slice(0,Math.ceil(typed*t.length)):t;
        return <g key={i} transform={st(x,(1-enter)*-11+bounce(f,cue,2))} opacity={enter}>
          {tile(0,3,w,36,n.dark,3)}
          {tile(0,0,w,36,active?n.gold:'#697287',3)}
          {tile(1,1,w-2,34,active?'#513948':'#272c43',2)}
          {shown&&<Txt x={w/2} y={17} c={active?n.gold:n.pale} sz={fit(shown,w-9,active?19:13)}>{shown}</Txt>}
          {active&&!shown&&<>{px(15,26,w-30,1,n.gold)}{px(w/2-1,9,2,14,n.gold,.5+.45*Math.cos(f*.27))}</>}
        </g>
      })}
    </g>
    <g transform={st(0,slide(f,0,18,9,0))}>
      <Helper x={51} y={111} g={g} s={1.06} talk={f>=d.first&&f<d.finish+21}/>
      <path d="M76 111H145V94H215V83" fill="none" stroke="#689f98" strokeDasharray="3 4" strokeWidth="2"/>
      {seq(3).map(i=>{
        const t=((f+15*i)%45)/45;
        return <g key={i}>{px(75+round(69*part(t,0,.41)+70*part(t,.52,.9)),109-round(17*part(t,.41,.52)+11*part(t,.9,1)),4,4,n.mint)}</g>
      })}
      <Txt x={119} y={130} sz={10} c={n.mint} shade={n.ink}>接着往下写</Txt>
    </g>
    <g opacity={block}>
      {px(180,106,1,32,n.edge)}
      <Item x={209} y={122} kind="book" s={1.1} g={g}/>
      <Check x={219} y={132+bounce(f,d.second+6)} s={1.18} c={n.red} fail/>
      <Txt x={267} y={121} sz={10.5} c={n.red} shade={n.ink}>没核对原文</Txt>
    </g>
    <Burst x={215} y={58} f={f-d.finish} r={26} c={C.gold}/>
  </>
}

function Bounds({d,frame:{f,g,shot}}:PageProps){
  const wrong=d.claim>d.last,hasTerm=/幻觉/.test(shot.lines.join(''));
  const start=Math.min(d.second,Math.round(shot.frames*.25));
  const step=Math.min(1,Math.max(.1,(shot.frames-start)/90));
  const elapsed=(f-start)/step;
  const track=ease(elapsed,6,37),extend=ease(elapsed,36,55);
  const proof=extend>.98,verdict=wrong?'第 '+d.claim+' 页超出全书范围':'页码在范围内，仍要核对原文';
  const max=Math.max(d.claim,d.last),length=236*d.last/max,end=236*d.claim/max;
  const top=hasTerm&&wrong?'看起来很真，也可能是幻觉':'回答和原书对得上吗？';
  const explain=hasTerm&&wrong&&/顺口|说了|接出|预测/.test(shot.lines.join(''))?ease(f,d.finish-8,d.finish+6):0;
  return <>
    <Night g={g} shade={.81}/>
    <g opacity={1-explain} transform={st(0,-13*explain)}><Heading title={top} sz={14.5}/></g>
    <g opacity={explain} transform={st(0,11*(1-explain))}>
      <Txt x={122} y={19} sz={13} align="end" c={n.gold}>接得顺</Txt>
      <Txt x={151} y={19} sz={18} c={n.red}>≠</Txt>
      <Txt x={179} y={19} sz={13} align="start" c={n.mint}>查过原文</Txt>
    </g>
    <g transform={st(21,38+slide(f,0,10,7,0)+knock(f,round(start+55*step),.65))}>
      <Bubble x={0} y={0} w={95} h={61} accent={n.red}>
        <Txt x={16} y={11} align="start" sz={8} c={n.red}>{d.source==='AI'?'AI 给的页码':'回答中的页码'}</Txt>
        <Bits x={47} y={37} v={String(d.claim)} s={numeral(d.claim,72,4.1)} c={n.gold} shade="#7e4148"/>
        <path d="M15 60h13L15 69Z" fill={n.slate}/>
      </Bubble>
    </g>
    <g transform={st(0,slide(f,0,12,10,0))}>
      <PageBook x={225} y={68} s={.91} flip={1} page={d.last}/>
    </g>
    <g opacity={ease(elapsed,1,13)} transform={st(135,73+bounce(f,start+5*step))}>
      <Txt x={0} y={-2} sz={24} c={wrong?n.red:n.mint} shade={n.dark}>{wrong?'>':d.claim===d.last?'=':'<'}</Txt>
    </g>
    <g transform={st(42,115)}>
      {px(0,0,236,3,n.edge)}
      {px(0,-1,length*track,5,n.mint)}
      {wrong&&px(length,-1,(end-length)*extend,5,n.red)}
      {seq(Math.min(max,48)).map(i=>{
        const x=round((i+1)*236/Math.min(max,48));
        return <g key={i}>{px(x,0,1,(i+1)%5?2:4,n.ink,.48)}</g>
      })}
      {px(round(length)-1,-5,3,13,n.pale,track)}
      {proof&&<g transform={st(end,1+bounce(f,start+55*step))}>{tile(-9,-9,18,18,n.dark,4)}
        {wrong?<Check x={0} y={0} fail c={n.red} s={1.15}/>:<Bits x={0} y={0} s={1.6} v="?" c={n.gold}/>}</g>}
    </g>
    <g opacity={ease(elapsed,50,64)}>
      <Txt x={160} y={135} sz={fit(verdict,270,11.4)} c={wrong?n.red:n.gold} shade={n.dark}>{verdict}</Txt>
    </g>
    {wrong&&<Burst x={278} y={116} f={elapsed-54} r={19} c={n.red}/>}
  </>
}

function Verify({d,frame:{f,g}}:PageProps){
  const turn=ease(f,d.first-14,d.first+12);
  const scan=f<d.first+11?-1:f<d.second?.4*ease(f,d.first+9,Math.max(d.first+10,d.second)):
    .4+.6*ease(f,d.second,d.finish+8);
  return <>
    <Night g={g} shade={.72}/>
    <Heading title="先翻回原书，再决定信不信" sz={14}/>
    <g transform={st(0,slide(f,0,15,17,0))}>
      <PageBook x={100} y={83} s={1.04} page={d.last} flip={turn} scan={scan} highlight={ease(f,d.first+18,Math.max(d.first+19,d.second))}/>
    </g>
    <g transform={st(203,44)}>
      {['找原句','对页码'].map((t,i)=>{
        const time=i?d.finish:d.second,active=ease(f,time-4,time+6);
        return <g key={i} transform={st(0,i*32)}>
          {tile(0,1,17,17,'#757485',2)}{tile(1,2,15,15,n.slate,1)}
          <g opacity={active}><Check x={9} y={9+bounce(f,time,2)} s={.84} c={n.mint}/></g>
          <Txt x={26} y={9} align="start" sz={13} c={active>.5?n.mint:n.pale} shade={n.dark}>{t}</Txt>
        </g>
      })}
      <g opacity={ease(f,d.finish+7,d.finish+18)} transform={st(0,slide(f,d.finish+7,d.finish+18,9,0))}>
        {px(0,66,88,1,n.edge)}
        <Txt x={44} y={82} c={d.claim>d.last?n.red:n.gold} sz={fit(String(d.claim),22,10.5)} shade={n.dark}>
          {d.claim>d.last?'没有第 '+d.claim+' 页':'再核实出处'}</Txt>
      </g>
    </g>
  </>
}

function Quantity({d,frame:{f,g,shot}}:{d:QuantityDemo;frame:Frame}){
  const max=Math.max(...d.values);
  return <>
    <Night g={g} shade={.8}/>
    <Heading title={shot.title}/>
    {d.values.map((v,i)=>{
      const cue=i?d.second:d.first,t=ease(f,cue-4,cue+12),color=i?n.mint:n.gold;
      const label=String(v)+d.unit,width=round(v/max*249*t);
      return <g key={i} transform={st(35,48+i*54)} opacity={ease(f,cue-13,cue)}>
        <Txt x={0} y={0} sz={fit(d.labels[i],150,10.5)} c={n.pale} align="start">{d.labels[i]}</Txt>
        <Txt x={249} y={0} sz={fit(label,91,12)} align="end" c={color}>{label}</Txt>
        {px(0,14,249,14,n.slate)}{px(0,14,width,14,color)}{px(0,25,width,3,n.dark,.22)}
        {seq(9).map(k=><g key={k}>{px(round((k+1)*24.9),14,1,14,n.dark,.29)}</g>)}
      </g>
    })}
  </>
}

function Steps({d,frame:{g,f,shot}}:{d:StepDemo;frame:Frame}){
  const row=107/d.steps.length;
  return <>
    <Night g={g} shade={.79}/>
    <Heading title={shot.title} x={190} w={222}/>
    <Pup x={54} y={135} g={g} s={1.75} side think/>
    {d.steps.map(({at,text},i)=>{
      const active=f>=at&&f<(d.steps[i+1]?.at??Infinity);
      return <g key={i} transform={st(104,38+row*(i+.5)+slide(f,at-6,at+3,5,0))} opacity={ease(f,at-8,at+1)}>
        {tile(-2,-10,19,19,active?n.gold:n.mint)}
        <Bits x={7} y={0} s={1.5} v={String(i+1)} c={n.dark}/>
        <Txt x={26} y={-1} align="start" sz={fit(text,166,13)} c={active?n.gold:n.pale}>{text}</Txt>
      </g>
    })}
  </>
}

export function NarratedScene({demo,frame,title}:{demo:Demonstration;frame:Frame;title:string}){
  switch(demo.kind){
    case 'transfer':return <><Night g={frame.g} shade={.8}/><Heading title={frame.shot.title}/>
      <g transform={st(10,40)}><Transfer d={demo} f={frame.f}/></g></>;
    case 'quantity':return <Quantity d={demo} frame={frame}/>;
    case 'sequence':return <Steps d={demo} frame={frame}/>;
    case 'pages':case 'reverse':return <Question d={demo} frame={frame} title={title}/>;
    case 'predict':return <Predict d={demo} frame={frame} title={title}/>;
    case 'bounds':return <Bounds d={demo} frame={frame} title={title}/>;
    case 'verify':return <Verify d={demo} frame={frame} title={title}/>;
    case 'fill':return <Fill d={demo} frame={frame} title={title}/>;
  }
}

export function PagePoster({title,page}:{title:string;page:PageDemo}){
  return <svg width="100%" height="100%" viewBox="0 0 320 180" shapeRendering="crispEdges" style={{display:'block'}}>
    <Night g={42} close/>
    <Host g={42} mood="surprise" open/>
    <Thought x={113} y={64} v="?" f={15} scale={.98}/>
    <Heading title={title} x={213} w={196} y={29} sz={18}/>
    <Bubble x={149} y={53} w={141} h={39} accent={n.red}>
      <Txt x={15} y={11} c={n.red} sz={8} align="start">{page.source}</Txt>
      <Txt x={77} y={21} sz={15} c={n.gold}>{'第 '+page.claim+' 页'}</Txt>
    </Bubble>
    <PageBook x={219} y={130} s={.88} page={page.last}/>
    <Spark x={281} y={105} f={22}/>
  </svg>
}
