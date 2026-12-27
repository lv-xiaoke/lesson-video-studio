import React from 'react';
import {C,px,st,seq,spin,tile,Lamp,Spark,round,Burst,Pup,bounce,slide,part,Txt,Check,type XY} from './art';
import {Gear} from './workshop';
import type {Shot,Beat} from '../../shared/pixel';

export type Frame={shot:Beat;f:number;g:number};
type Icon=Shot['prop'];
const path=(d:string,fill:string)=><path d={d} fill={fill}/>;
const outline=(d:string,fill:string)=><path d={d} fill={fill} stroke={C.ink} strokeWidth={1.8} strokeLinejoin="miter"/>;
export function Helper({x,y,g,s=1,happy=false,pick=false,talk=false}:XY&{
  g:number;s?:number;happy?:boolean;pick?:boolean;talk?:boolean
}){
  const bob=round(2*Math.sin(g*.118)),wave=round(2*Math.sin(g*.205)),blink=g%95>=92;
  return <g transform={st(x,y+bob,s)}>
    {tile(-10,10,20,14,C.ink,3)}{tile(-8,11,16,11,'#62999f',2)}
    {px(-7,13,14,6,C.cream)}{px(-5,15,10,3,C.ink)}
    {seq(3).map(i=><g key={i}>{px(-4+i*3,16,2,1,(Math.floor(g/8)+i)%3===1?C.mint:C.teal)}</g>)}
    {px(-5,23,10,2,C.ink)}{px(-4,24,8,3,C.ice)}{px(-2,25,4,2+g%4,C.mint)}
    {[-1,1].map(k=><g key={k} transform={st(k*(pick?17:13),pick&&k<0?7+wave:17+k*wave)}>
      {tile(-4,-4,8,10,C.ink,2)}{tile(-3,-3,6,7,'#abceca',1)}{px(-2,-2,3,2,C.light)}
    </g>)}
    {px(-2,-16,4,9,C.ink)}{px(-1,-17,2,8,C.hi)}<Lamp x={0} y={-16} c={happy?C.yellow:C.red} r={2}/>
    {tile(-19,-4,38,12,C.ink,2)}{tile(-18,-3,36,9,'#368e98',2)}
    {tile(-16,-11,32,25,C.ink,5)}{tile(-14,-9,28,21,'#8ca6b0',4)}
    {tile(-14,-9,28,18,'#ffe6b4',4)}{px(-10,-8,16,2,C.light)}
    {tile(-12,-6,24,15,C.ink,3)}{tile(-10,-5,20,12,'#14303e',2)}
    {[-1,1].map(k=><g key={k} transform={st(k*6,0)}>
      {happy?<>{px(-3,0,6,2,C.mint)}{px(-2,-2,4,2,C.mint)}{px(-1,0,2,2,C.lake)}</>:px(-1,-1,3,blink?1:4,C.mint)}
      {px(-1,4,3,1,'#f89783')}
    </g>)}
    {px(-2,talk&&g%8<5?3:4,4,talk&&g%8<5?3:1,C.mint)}
    {px(5,-8,4,1,C.cream)}{px(7,10,3,1,C.teal)}
  </g>
}
function symbol(kind:Icon,g:number){
  switch(kind){
    case 'globe':return <>
      {tile(-13,-13,26,26,C.ink,8)}{tile(-11,-11,22,22,'#428ac9',7)}
      {path('M-10 -5h4v-4h6v3h4v4H0v4h-6v-3h-4ZM-4 4h9v4h-4v3h-5ZM7 -6h2v3h2v6H6Z',C.mint)}
      {px(-6,-9,7,2,C.light,.62)}{px(-9,-6,3,2,C.light,.62)}{px(-7,6,14,3,C.navy,.24)}
    </>;
    case 'sun':return <>{seq(8).map(i=><g key={i} transform={spin(i*45+g*.42)}>{px(-1,-15,3,5,C.gold)}</g>)}
      {tile(-9,-9,18,18,C.gold,5)}{tile(-7,-7,14,14,C.yellow,4)}{px(-5,-4,6,3,C.cream)}</>;
    case 'cloud':return <>
      {tile(-14,-5,28,15,C.ink,4)}{tile(-9,-10,16,12,C.ink,4)}
      {tile(-12,-3,24,11,C.ice,3)}{tile(-7,-8,13,11,C.light,4)}{px(-9,-3,18,8,C.light)}
    </>;
    case 'drop':return <>{outline('M0-14L5-5H7V-2H9V6H7V9H4V11H-4V9H-7V6H-9V-2H-7V-5H-5Z','#4eabdc')}{px(-5,0,3,6,C.light)}{px(-3,-3,3,4,C.ice)}</>;
    case 'battery':return <>
      {tile(-13,-8,24,16,C.ink,2)}{px(11,-4,3,8,C.ink)}{px(-11,-6,20,12,C.light)}
      {seq(3).map(i=><g key={i}>{px(-10+6*i,-5,5,10,i<1+Math.floor(g/13)%3?C.jade:C.metal)}</g>)}
    </>;
    case 'magnet':return <>
      {outline('M-11-12H-3V3H3V-12H11V6H8V10H-8V6H-11Z',C.red)}{px(-10,-11,6,5,C.ice)}{px(4,-11,6,5,C.cream)}
      {px(-9,-5,2,9,C.pink)}
    </>;
    case 'rack':return <>{seq(3).map(i=><g key={i} transform={st(0,-9+i*8)}>
      {tile(-13,-4,26,9,C.ink,2)}{px(-11,-2,22,5,C.metal)}{px(-9,-1,9,2,C.navy)}
      {px(5,-1,3,2,i===Math.floor(g/7)%3?C.yellow:C.mint)}
    </g>)}</>;
    case 'lens':return <>
      <g transform={spin(-43)}>{px(-3,3,7,16,C.ink)}{px(-1,5,3,12,C.gold)}</g>
      {tile(-12,-13,20,20,C.ink,5)}{tile(-10,-11,16,16,C.ice,4)}{tile(-8,-9,12,12,C.teal,4)}
      {px(-6,-7,5,2,C.light)}{px(-7,-5,2,4,C.light)}
    </>;
    case 'robot':return <Helper x={0} y={-2} s={.53} g={g}/>;
    case 'book':return <>{tile(-12,-10,24,21,C.ink,2)}{px(-10,-9,20,18,C.red)}{px(-8,-8,15,12,'#a74749')}
      {px(-8,5,18,3,C.cream)}{px(-8,-10,2,15,C.gold)}{px(-3,-6,9,6,C.yellow)}{px(-2,-4,6,1,C.darkRed)}</>;
    case 'calendar':return <>
      {tile(-12,-10,24,22,C.ink,2)}{px(-10,-8,20,18,C.cream)}{px(-10,-8,20,5,C.red)}
      {[-6,4].map(x=><g key={x}>{px(x,-12,3,6,C.ink)}{px(x+1,-11,1,4,C.metal)}</g>)}
      {seq(8).map(i=><g key={i}>{px(-8+i%4*5,-1+Math.floor(i/4)*5,3,3,i===6?C.red:'#bc8864')}</g>)}
    </>;
    case 'note':return <>{outline('M-10-11h20V6H5v5h-15z',C.yellow)}{px(-8,-9,15,2,C.cream)}
      {px(-6,-3,11,2,C.copper)}{px(-6,1,8,2,C.copper)}{px(4,5,5,5,C.gold)}{px(-4,-12,8,4,'#f6d7af')}</>;
    case 'file':return <>{outline('M-12-9h9v3h14v16h-23z',C.gold)}{px(-9,-4,18,12,C.cream)}{px(-5,-3,10,2,C.metal)}
      {outline('M-10-1H13L10 10H-12z',C.yellow)}{px(-8,0,18,1,C.light)}{px(-6,3,7,2,C.brass)}</>;
    case 'mail':return <>{tile(-13,-9,26,19,C.ink,2)}{px(-11,-7,22,15,C.paper)}
      {path('M-11-7H11L0 2Z',C.light)}<path d="M-11-6L0 3L11-6M-11 7L-5 0M11 7L5 0" fill="none" stroke={C.copper} strokeWidth={1.6}/>{tile(-3,-1,6,6,C.red,1)}</>;
    case 'map':return <>{outline('M-11-7l8-3l7 3l8-3v17l-8 3l-7-3l-8 3z',C.cream)}
      {path('M-3-9l7 3V9l-7-3z','#75b79a')}{px(-10,3,5,2,C.ice)}{px(-5,0,5,4,C.ice)}<Check x={6} y={-3} s={.52} c={C.darkRed}/></>;
    case 'chat':return <>{outline('M-12-9H12V5H-1L-7 11V5H-12Z',C.ice)}{px(-9,-7,14,1,C.light)}
      {[0,1,2].map(i=><g key={i}>{px(-7+i*5,-3+(Math.floor(g/6)%3===i?-2:0),3,3,C.ink)}</g>)}</>;
    case 'key':return <g transform={spin(-30)}>
      {tile(-13,-7,14,14,C.ink,3)}{px(-2,-3,16,7,C.ink)}{px(5,0,8,7,C.ink)}
      {tile(-11,-5,10,10,C.yellow,2)}{px(-8,-2,4,4,C.ink)}{px(-2,-1,14,3,C.gold)}
      {px(-2,-2,14,2,C.yellow)}{px(6,1,2,4,C.yellow)}{px(10,1,2,4,C.yellow)}{px(-9,-4,5,1,C.light)}
    </g>;
    case 'lock':return <>
      {tile(-8,-12,16,17,C.ink,4)}{tile(-6,-10,12,13,C.ice,3)}{tile(-3,-7,6,8,C.navy,2)}
      {tile(-11,-3,22,15,C.ink,2)}{tile(-9,-1,18,11,C.gold,2)}{px(-8,-1,16,4,C.yellow)}{px(-2,2,4,3,C.ink)}{px(-1,4,2,4,C.ink)}
    </>;
    case 'cup':return <>{tile(2,-6,12,14,C.ink,3)}{tile(3,-4,9,11,C.paper,2)}{px(7,-2,3,6,C.ink)}
      {tile(-11,-7,20,18,C.ink,3)}{tile(-9,-5,16,14,C.red,2)}{px(-9,-5,16,2,C.light)}{px(-7,-1,3,7,C.pink)}
      {px(-5,-10-g%4,2,3,C.cream)}{px(2,-11,2,3,C.light)}</>;
    case 'boat':return <>{outline('M-12 3H13L7 10H-7Z',C.red)}{px(-1,-12,2,16,C.ink)}
      {path('M-2-11V1H-11Z',C.cream)}{path('M2-8V1H10Z',C.yellow)}{px(-13+g%5,10,22,2,C.ice)}</>;
    case 'leaf':return <>{outline('M-9 7V-3h3v-3h6v-3h7v-3h4V1H8v5H5v3H-6z',C.mint)}
      {path('M-8 7L9-9V1H6v4H3v2z','#35ac7d')}<path d="M-12 12L7-7M-5 6V-2M0 2H6" stroke="#1c645f" strokeWidth="2"/></>;
    case 'heart':return <>{outline('M-12-6h3v-3h6v3h6v-3h6v3h3v7h-3v3H6v3H3v3h-6V7h-3V4h-3V1h-3z',C.red)}
      {px(-8,-6,4,3,C.light)}{px(-9,-3,2,2,C.pink)}{px(0,4,4,2,C.darkRed)}</>;
    case 'star':return <>{outline('M0-12l4 8h8L6 2l2 9L0 6l-8 5l2-9l-6-6h8z',C.yellow)}
      {px(-4,-2,3,2,C.light)}{px(1,2,3,2,C.gold)}</>;
    case 'check':return <>{tile(-12,-12,24,24,C.ink,6)}{tile(-10,-10,20,20,C.mint,6)}<Check x={0} y={0} c="#225a5b"/></>;
    case 'bulb':return <>
      {tile(-10,-12,20,19,C.ink,5)}{tile(-8,-10,16,15,C.yellow,4)}{px(-5,-8,5,3,C.light)}
      {px(-2,0,4,6,C.gold)}{px(-6,6,12,5,C.ink)}{px(-4,7,8,2,C.ice)}{px(-3,10,6,2,C.metal)}
    </>;
    case 'coin':case 'target':case 'clock':return <>
      {tile(-12,-12,24,24,C.ink,6)}{tile(-10,-10,20,20,kind==='coin'?C.gold:kind==='target'?C.red:C.ice,5)}
      {tile(-8,-8,16,16,kind==='coin'?C.yellow:C.cream,4)}
      {kind==='coin'?<><Txt x={0} y={0} sz={12} c={C.copper}>元</Txt>{px(-7,-7,5,2,C.light)}</>:
        kind==='target'?<>{tile(-6,-6,12,12,C.red,3)}{tile(-4,-4,8,8,C.cream,2)}{px(-2,-2,4,4,C.red)}</>:
        <>{px(-1,-6,2,7,C.navy)}<g transform={spin(g*3)}>{px(-1,-1,7,2,C.darkRed)}</g></>}
    </>;
    case 'code':return <>
      {tile(-13,-10,26,20,C.ink,3)}{px(-11,-8,22,16,C.lake)}{px(-11,-8,22,3,C.ice)}
      <path d="M-4-3l-5 4l5 4M4-3l5 4l-5 4M1-3L-1 5" strokeWidth={2} fill="none" stroke={C.mint}/>
    </>;
    case 'chip':return <>
      {[0,90,180,270].map(a=><g key={a} transform={spin(a)}>{seq(4).map(i=><g key={i}>{px(-8+5*i,-13,3,6,C.yellow)}</g>)}</g>)}
      {tile(-10,-10,20,20,C.ink,2)}{px(-8,-8,16,16,C.jade)}{px(-6,-6,12,12,C.lake)}
      {px(-4,-4,8,8,C.mint)}{px(-3,-3,6,2,C.light)}
    </>;
    case 'box':return <>{tile(-12,-10,24,21,C.ink,2)}{px(-10,-8,20,17,C.brass)}{px(-10,-8,20,6,C.yellow)}
      {px(-10,-3,20,2,C.copper)}{px(-3,-8,6,12,C.paper)}{px(4,5,4,2,C.cream)}</>;
    case 'gear':return <Gear x={0} y={0} g={g} r={12} c={C.yellow}/>;
  }
}
export function Item({kind,x,y,g,s=1,glow=false,angle=0}:XY&{
  kind:Icon;g:number;s?:number;glow?:boolean;angle?:number
}){
  return <g transform={st(x,y,s)+' '+spin(angle)}>
    {glow&&<>{tile(-16,-16,32,32,C.yellow,8,.12)}{tile(-20,-20,40,40,C.yellow,10,.07)}
      <Spark x={15} y={-12} f={g} s={.8}/><Spark x={-14} y={10} f={g+10} s={.7}/>
    </>}
    {symbol(kind,g)}
  </g>
}
export function Actor({frame,x,y,s=1.5,flip=false}:XY&{frame:Frame;s?:number;flip?:boolean}){
  const {shot:t,f,g}=frame;
  const moving=t.action==='walk'&&f<t.hit+3;
  const work=t.action==='write'&&f>=t.first&&f<t.reveal;
  const reach=['press','give','point'].includes(t.action);
  const turn=reach&&f<t.second+9;
  const hand=part(f,t.hit-10,t.hit)*part(-f,-t.second-6,-t.second+7);
  const jump=t.action==='jump'?bounce(f,t.hit-8,13,18):bounce(f,t.reveal,4);
  const dx=(flip?-1:1)*(moving?slide(f,0,t.hit,-26,0):0);
  return <g transform={st(x+dx,y)+' scale('+(flip?-1:1)+' 1)'}>
    <Pup x={0} y={0} g={g} s={s} mood={f>=t.reveal?'happy':t.mood} walk={moving} jump={jump}
      writing={work} side={work||moving||turn} think={t.action==='inspect'||t.mood==='curious'}/>
    {(work||reach)&&<g transform={st(0,jump,s)}>
      {work&&<>{tile(11,-12,17,8,C.ink,1)}{px(12,-11,15,6,C.cream)}{px(14,-10,round(9*(f%19)/19)+1,1,C.copper)}</>}
      {turn&&<>
        {tile(10,-16,8+round(7*hand),6,C.ink,1)}{px(11,-15,6+round(7*hand),4,C.cream)}
        {t.action==='give'&&<Item x={20+round(7*hand)} y={-21} s={.55} kind={t.prop} g={g}/>}
        {t.action==='press'&&<><g transform={st(27,-11)}>{tile(-4,-7,8,16,C.ink,2)}{px(-6+round(hand*2),-6,6,8,hand>.7?C.mint:C.red)}</g><Burst x={26} y={-13} f={f-t.hit} r={8}/></>}
        {t.action==='point'&&hand>.6&&<Spark x={29} y={-14} f={f} s={.8}/>}
      </>}
    </g>}
  </g>
}
