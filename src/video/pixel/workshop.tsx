import React, {type ReactNode} from 'react';
import {C,Room,Bits,Txt,Lamp,Bolt,Spark,px,tile,seq,round,spin,st,part,cam,ease,slide, type XY,Housing} from './art';

export function PanelRoom({g,dawn=0,pan=0}: {g:number;dawn?:number;pan?:number}){
  return <g>
    <g transform={cam(160,83,1.12,pan,0)}>
      <Room frame={g}/>
      {dawn>0&&<g opacity={dawn}>
        {px(44,30,97,56,'#ffad81')}{px(44,30,97,13,'#99748c')}{px(44,43,97,12,'#dc8182')}
        {px(44,55,97,5,'#ffa57b')}{px(44,60,97,6,'#ffc686')}{px(44,66,97,19,'#ffdc96')}
        <g transform={st(65,79-21*dawn)}>{tile(-9,-10,20,20,'#ffecaa',5)}{tile(-7,-8,16,16,'#fff3c6',4)}</g>
        <path d="M44 75h9v-8h8v4h6v-6h5v6h6v3h8v-4h8v5h8v-10h7v6h9v-7h5v5h9v5h9v13H44z" fill="#a06976"/>
        <path d="M44 81h10v-8h7v5h12v-3h6v4h15v-3h5v-3h9v7h7v-8h12v3h6v-6h8v18H44z" fill="#594459"/>
        {px(90,29,3,59,'#332337')}{px(43,57,99,3,'#493244')}
        {px(0,0,320,180,'#ffac66',.119)}
      </g>}
    </g>
    <path d="M2 12v8h60v-4h27V8h88v8h19v-5h66v7h33V6" stroke="#161b31" fill="none" strokeWidth="2"/>
    {[24,61,114,153,199,233,275].map((x,i)=><g key={i} transform={st(x,[20,20,8,8,11,11,18][i])}>
      {px(-2,0,4,4,C.ink)}{tile(-2,4,4,5,C.yellow,1)}{px(-1,4,2,3,C.cream)}
      {tile(-5,1,10,11,C.yellow,2,.08)}
    </g>)}
    {seq(21).map(i=><g key={i}>{px((i*43+Math.floor(g/9))%336-9, 24+((i*17+Math.floor(g/12))%110),1,1,C.paper,.15+(i%3)*.075)}</g>)}
    {px(0,0,320,180,C.ink,.19)}
    {dawn>0&&<path d="M19 23h95l127 127H68z" fill="#ffd189" opacity={dawn*.14}/>}
  </g>
}

export function Bench({y=133}:{y?:number}){
  return <g transform={st(0,y)}>
    {px(0,0,320,92,C.ink)}{px(0,2,320,13,'#a56151')}{px(0,2,320,2,'#eea66c')}
    {px(0,6,320,7,'#bd795b')}{px(0,14,320,2,'#674153')}{px(0,16,320,2,'#e59a67')}
    {px(0,20,320,65,'#5d3e52')}{px(0,23,320,3,'#432f43')}
    {seq(12).map(i=><g key={i}>{px(i*28-3,5+(i*7%8),12+(i*17%12),1,'#854e50')}{px(i*28+8,7+(i*5%6),9,1,C.paper,.29)}</g>)}
    {seq(5).map(i=><g key={i}>{px(i*72,23,3,52,'#37283c')}{px(i*72+4,23,1,55,'#825047')}{px(i*72+13,28,47,22,'#463343')}</g>)}
  </g>
}
export function DeskLamp({x,y,angle=0,flip=false,s=1}:XY&{angle?:number;flip?:boolean;s?:number}){
  return <g transform={st(x,y,s)+' scale('+(flip?-1:1)+' 1)'}>
    <g transform={spin(angle)}>
      {tile(-13,-6,27,7,C.ink,2)}{px(-11,-5,23,3,C.gold)}{px(-8,-5,13,1,C.cream)}
      <path fill="none" stroke={C.ink} strokeWidth={7} d="M0 -5l-11 -27 17 -17"/>
      <path fill="none" stroke="#c1654c" strokeWidth={3} d="M0 -5l-11 -27 17 -17"/>
      <Bolt x={-11} y={-32} c={C.yellow}/>
      <g transform="translate(7 -49)">
        <path d="M-7 13l-8 34h64L16 13z" fill="#ffbf68" opacity={.14}/>
        <path d="M-3 13l2 34h39L12 13z" fill="#ffe88b" opacity={.10}/>
        {tile(0,9,12,8,C.ink,2)}{tile(2,9,8,7,'#fff1ae',2)}
        <path d="M-11 11l6-11h3v-4h8v4h4l9 12v2h-30z" fill={C.ink}/>
        <path d="M-8 11l6-9h10l7 9z" fill={C.gold}/>{px(-5,10,19,2,C.yellow)}
        {px(1,0,4,3,C.yellow)}{px(-2,4,4,4,C.cream)}{px(-4,7,4,2,C.cream)}
      </g>
    </g>
  </g>
}
export function Wall({g,shut=0,dim=.16}: {g:number;shut?:number;dim?:number}){
  return <g>
    {px(-28,-20,380,245,'#1d253b')}
    {seq(9).map(i=><g key={i} transform={st(i*44-31,0)}>
      {px(0,-10,40,160,i%2?'#2d354e':'#343651')}{px(0,1,1,145,'#444760')}
      {seq(3).map(j=><g key={j}><Bolt x={6} y={j*45+12}/>{px(12,j*45+12,26,2,C.navy)}</g>)}
    </g>)}
    {[11,23,122].map((y,k)=><g key={y}>
      {px(-27,y,380,9,C.ink)}{px(-27,y+1,380,5,k===1?'#734551':'#465373')}{px(-27,y+2,380,1,k===1?C.hi:'#7684a7')}
      {[17,85,151,225,283].map(x=><g key={x}>{px(x,y-2,8,12,C.ink)}{px(x+1,y,6,7,C.edge)}{px(x+2,y,1,7,C.metal)}</g>)}
    </g>)}
    {[13,303].map((x,i)=><g key={i}>
      {px(x-4,-10,13,172,C.ink)}{px(x-2,-10,8,168,'#885252')}{px(x-1,-10,2,170,C.hi)}
      {[27,82,124].map(y=><g key={y}>{tile(x-7,y,19,12,C.ink,2)}{px(x-5,y+2,15,7,C.metal)}{px(x-1,y+2,4,7,C.hi)}</g>)}
    </g>)}
    {px(0,126,320,75,'#20213a')}
    {seq(13).map(i=><g key={i}>{px(26*i,127,24,43,C.lapis)}{px(26*i,127,23,1,C.blue)}</g>)}
    {seq(10).map(i=><g key={i}>
      {px(35+i*26,17,17,3,i%5===Math.floor(g/9)%5?C.ice:C.teal,.7)}
      {px(35+i*26,121,14,3,C.brass,.72)}
    </g>)}
    {px(0,0,320,180,C.ink,dim)}
    {shut>0&&seq(19).map(j=><g key={j} transform={st(0,j*10-190+shut*190)}>
      {px(-8,0,340,10,C.navy)}{px(-8,2,340,7,C.lapis)}{px(-8,2,340,1,C.metal)}
    </g>)}
  </g>
}
export function Screen({x,y,w,h,g,bg='#122c38',color=C.teal,children}:XY&{w:number;h:number;g:number;bg?:string;color?:string;children?:ReactNode}){
  const scan=(Math.floor(g/2)%(h-8))+4;
  return <g transform={st(x,y)}>
    {tile(0,1,w,h+1,C.hi,5)}{tile(0,0,w,h,C.ink,5)}{tile(3,3,w-6,h-6,color,4)}
    {tile(4,5,w-8,h-9,bg,4)}
    {seq(Math.floor((h-12)/4)).map(i=><g key={i}>{px(6,7+i*4,w-12,1,C.ice,.032)}</g>)}
    {px(7,scan,w-14,1,C.ice,.044)}
    {px(9,6,w*.38,1,C.cream,.10)}{px(6,9,1,h*.39,C.cream,.085)}
    {children}
  </g>
}
export function Gear({x,y,g,r=14,reverse=false,c=C.brass,still=false}:XY & {g:number;r?:number;reverse?:boolean;c?:string;still?:boolean}){
  return <g transform={st(x,y,r/16)}>
    <g transform={spin((reverse?-1:1)*(still?0:Math.floor(g/2)*9))}>
      {seq(8).map(i=><g key={i} transform={spin(i*45)}>{px(-4,-18,8,11,C.ink)}{px(-2,-16,4,7,c)}</g>)}
      {tile(-13,-13,26,26,C.ink,5)}{tile(-11,-11,22,22,c,5)}{tile(-8,-8,16,16,C.navy,3)}
      {px(-2,-9,4,18,c)}{px(-9,-2,18,4,c)}
    </g>
    <Bolt x={0} y={0} c={C.paper}/>
  </g>
}
export function Belt({x,y,w,g,dir=1}:XY&{g:number;w:number;dir?:number}){
  return <g transform={st(x,y)}>
    {tile(0,0,w,21,C.ink,5)}{tile(2,2,w-4,16,'#695a71',4)}
    {tile(4,5,w-8,11,C.navy,3)}
    {seq(Math.floor((w-8)/13)).map(i=><g key={i} transform={st(10+(i*13+Math.floor(g*dir/2)+w*100)%(w-19),10)}>
      {tile(-4,-4,8,8,'#677392',2)}{px(-2,-2,4,4,C.navy)}
    </g>)}
    {seq(Math.floor(w/14)).map(i=><g key={i}>{px(2+(i*14+Math.floor(g*dir*1.6)+w*100)%(w-10),1,7,2,C.hi)}</g>)}
    {px(9,18,w-18,1,'#8f7890')}
  </g>
}
export function Mug({x,y,g}:XY&{g:number}){
  return <g transform={st(x,y)}>
    {tile(3,-13,10,11,C.ink,2)}{tile(5,-11,6,7,C.hi,1)}{px(7,-9,3,3,C.ink)}
    {tile(-8,-15,17,16,C.ink,2)}{tile(-6,-14,13,13,C.brass,2)}{px(-5,-13,7,11,C.yellow)}
    {px(-6,-14,13,2,C.cream)}{px(-3,-9,4,3,C.cream)}
    {seq(7).map(i=><g key={i}>{px(round(1.5*Math.sin(g/9+i)), -16-(i*2+Math.floor(g/5))%15,2,2,C.paper,.43-i*.041)}</g>)}
  </g>
}
