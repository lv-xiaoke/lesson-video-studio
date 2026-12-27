import React from 'react';
import type {Demonstration} from '../../shared/demonstration';
import type {Palette} from './diagrams';
import {Transfer} from '../pixel/Transfer';
import {PageBook} from '../pixel/PageBook';

export const demoNames:Record<Demonstration['kind'],string>={
  transfer:'传递过程',pages:'查页码',reverse:'查页码',fill:'补全空格',predict:'续写文字',bounds:'对照页码',verify:'查阅原文',quantity:'数值对照',sequence:'按顺序操作'
};
const between=(f:number,start:number,end=start+12)=>{
  const p=Math.min(1,Math.max(0,(f-start)/Math.max(1,end-start)));
  return p*p*(3-2*p);
};

// Preserve the chosen illustration palette and its title/caption area. Use the
// same data, units and caption anchors as the pixel performance.
export function DiagramDemo({d,f,c}:{d:Demonstration;f:number;c:Palette}){
  if(d.kind==='transfer')return <g transform="translate(0 66) scale(2.4)"><Transfer d={d} c={c} f={f}/></g>;
  if(d.kind==='sequence')return <g>{d.steps.map(({text,at},i)=>{
    const active=f>=at&&f<(d.steps[i+1]?.at??Infinity);
    const y=(i+.5)*400/d.steps.length;
    return <g key={i} transform={'translate(64 '+y+')'} opacity={between(f,at-5,at+5)}>
      <circle r="33" fill={active?c.accent:c.panel} stroke={c.accent} strokeWidth="3"/>
      <text y="12" textAnchor="middle" fontSize={36} fontWeight="700" fill={active?c.paper:c.ink}>{i+1}</text>
      <text x="68" y="15" fontSize="44" fontWeight="700" fill={c.ink}>{text}</text>
    </g>
  })}</g>;
  if(d.kind==='quantity')return <g>{d.values.map((v,i)=>{
    const at=i?d.second:d.first,ink=i?c.accent:c.second;
    const value=String(v)+d.unit;
    return <g key={i} transform={'translate(42 '+(90+i*182)+')'} opacity={between(f,at-12,at)}>
      <text y="4" fontSize={Math.min(36,345/d.labels[i].length)} fontWeight="600" fill={c.ink}>{d.labels[i]}</text>
      <text x="631" y="4" fontSize={Math.min(55,256/value.length)} textAnchor="end" fontWeight="800" fill={ink}>{value}</text>
      <rect y="35" width={632} height="38" rx="8" fill={c.soft}/>
      <rect y="35" width={632*between(f,at-4,at+14)*v/Math.max(...d.values)} height="38" rx="8" fill={ink}/>
    </g>
  })}</g>;
  if(d.kind==='predict'||d.kind==='fill'){
    const progress=between(f,d.finish,d.finish+18),value=String(d.claim);
    return <g textAnchor="middle" fontWeight={700}>
      <rect x="30" y="81" width="660" height="195" rx="24" fill={c.panel} stroke={c.muted} strokeWidth="3"/>
      <text x="205" y="202" fill={c.ink} fontSize="49">这句话在第</text>
      <path d="M355 228H545" fill="none" stroke={c.accent} strokeWidth="4"/>
      <text x="450" y="202" fill={c.accent} fontSize="65">{value.slice(0,Math.ceil(progress*value.length))}</text>
      <text x="606" y="202" fill={c.ink} fontSize="49">页</text>
      <text x="360" y="352" fill={c.ink} fontSize="37" opacity={between(f,d.second-3)}>{d.kind==='fill'?'试填一个页码':'这一步还没有核对原文'}</text>
    </g>;
  }
  if(d.kind==='verify')return <PageBook x={350} y={178} s={3.9} page={d.last} flip={between(f,d.first-10,d.first+7)}
    scan={f<d.first+7?-1:between(f,d.first+7,d.finish+7)} highlight={between(f,d.second-16,d.second)}/>;
  const reverse=d.kind==='reverse',both=d.kind==='bounds';
  const turn=reverse?0:d.second,answer=reverse?d.finish:d.first,last=reverse?d.first:d.finish;
  return <g textAnchor="middle" fontWeight="700">
    <g opacity={both?1:between(f,answer-7,answer+3)}>
      <rect x="5" y="89" width="216" height="181" rx="18" fill={c.panel} stroke={c.accent} strokeWidth="3"/>
      <text x="113" y="141" fill={c.ink} fontSize="28">{d.source==='AI'?'AI 的回答':'回答'}</text>
      <text x="113" y="231" fill={c.accent} fontSize={Math.min(74,270/String(d.claim).length)}>{d.claim}</text>
    </g>
    <g opacity={both?1:between(f,turn-6,turn+5)}>
      <PageBook x={516} y={178} s={2.46} page={d.last} flip={both?1:between(f,turn,last)}/>
    </g>
    <g opacity={between(f,both?d.second:d.finish)}>
      <text x="269" y="201" fontSize="62" fill={c.ink}>{d.claim===d.last?'=':d.claim>d.last?'>':'<'}</text>
      <text x="360" y="360" fontSize="40" fill={c.ink}>{d.claim>d.last?'超出全书范围':'还需要核对原文'}</text>
    </g>
  </g>;
}
