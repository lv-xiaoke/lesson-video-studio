import React from 'react';
import type {TransferDemo} from '../../shared/demonstration';
import {textWidth} from '../../shared/pixel';
import {C,Txt,px,st,tile,seq,ease,bounce,Check} from './art';

type Colors={ink:string;paper:string;panel:string;accent:string;warm:string;muted:string};
const dark={ink:C.light,paper:C.ink,panel:'#252d45',accent:C.mint,warm:C.yellow,muted:'#7a8299'};
const fit=(s:string,max:number)=>Math.min(11,max/Math.max(1,textWidth(s)));

// 300 × 102. Move only the named payload. An unsuccessful delivery stops before
// the destination, so the motion cannot say the opposite of the spoken sentence.
export function Transfer({d,f,c=dark}:{d:TransferDemo;f:number;c?:Colors}){
  const start=d.second-9,end=Math.max(start+14,d.finish+5);
  const t=ease(f,start,end),x=49+(d.blocked?80:202)*t;
  const arrived=f>=end,accent=d.blocked?c.warm:c.accent;
  return <>
    {px(48,49,204,2,c.muted,.42)}
    {seq(18).map(i=><g key={i}>{px(54+i*11,49,5,2,c.muted)}</g>)}
    {px(49,49,x-49,2,accent)}
    {[d.from,d.to].map((label,i)=>{
      const on=i?arrived&&!d.blocked:f<start||d.blocked;
      const color=on?c.accent:c.muted;
      return <g key={i} transform={st(i?251:49,50)}>
        {tile(-44,-18,88,38,c.panel,4)}{px(-42,17,84,2,color)}
        {px(-36,-11,4,4,color)}{px(-29,-11,4,4,c.muted)}
        <Txt x={0} y={4} c={c.ink} sz={fit(label,75)}>{label}</Txt>
      </g>
    })}
    <path d={'M'+x+' 23V44'} fill="none" stroke={accent} strokeWidth="1.5" strokeDasharray="3 2"/>
    <g transform={st(x,14+bounce(f,start,5)+bounce(f,end,2))}>
      {tile(-39,-11,78,22,accent,3)}
      <Txt x={0} y={0} sz={fit(d.item,69)} c={c.paper}>{d.item}</Txt>
    </g>
    {f>=start&&<g transform={st(150,88)}>
      <Txt x={0} y={0} sz={11} c={accent}>{(d.blocked?'未':'')+d.verb}</Txt>
    </g>}
    {f>=start&&d.blocked?<g transform={st(150,50)}>
      {tile(-12,-12,24,24,c.paper,3)}<Check x={0} y={0} c={c.warm} s={1.5} fail/>
    </g>:<path d="M189 42L200 50L189 58Z" fill={c.accent}/>}
  </>
}
