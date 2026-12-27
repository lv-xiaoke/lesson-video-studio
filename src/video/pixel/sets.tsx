import React from 'react';
import {C,st,px,tile,seq,round,Spark} from './art';
import {Bench,Wall,PanelRoom,Gear} from './workshop';
import {Item,type Frame} from './actors';

function Tree({x,y,s,g}:{x:number;y:number;s:number;g:number}){
  const k=round(1.5*Math.sin(g/18+x));
  return <g transform={st(x,y,s)}>
    {px(-6,-48,12,49,'#36263c')}{px(-4,-48,8,48,'#a45b4a')}{px(-2,-26,3,25,'#dd8048')}
    <g transform={st(k,-39)}>
      {tile(-28,-23,54,37,'#193e42',9)}{tile(-21,-36,41,39,'#193e42',7)}
      {tile(-26,-22,48,27,'#307455',8)}{tile(-18,-34,36,29,'#3f9662',7)}
      {tile(-11,-32,26,18,'#8cbc59',6)}{tile(-22,-20,16,13,'#6fb45c',4)}
      {seq(11).map(i=><g key={i}>{px(i*17%32-15,i*7%24-25,3,2,i%3?'#b6d86c':'#f59e5a')}</g>)}
    </g>
  </g>
}
export function Landscape({g,city=false}: {g:number;city?:boolean}){
  const move=round(6*Math.cos(g*.02));
  return <g>
    {['#365c90','#4d93b0','#78b4bd','#adcdbf','#ffce89','#ffa37c','#bb7183'].map((c,i)=><g key={c}>{px(0,i*16,320,16,c)}</g>)}
    {tile(222,17,68,68,'#ffe4ab',18,.15)}{tile(233,28,46,46,'#ffdb86',12)}{tile(236,30,40,40,'#fff3ba',10)}
    {[0,1,2,3].map(i=><g key={i} transform={st((38+Math.floor(g/(i+5))+i*103)%438-68,23+i*13)}>
      <path d="M0 8h9V4h7V0h17v3h8v5h11v3H0" fill="#ffe8cd"/>{px(13,13,57,2,C.cream,.6)}
    </g>)}
    <path d="M-9 90L38 51L64 78L103 42L155 84L207 47L240 77L268 60L330 92V130H-9Z" fill="#887590"/>
    <path d="M-9 99L22 77L40 88L87 60L120 91L153 63L219 93L290 69L334 96V143H-9Z" fill="#526480"/>
    <g transform={st(move,0)}>
      {city?seq(17).map(i=>{
        const h=29+(i*19)%56;
        return <g key={i} transform={st(-16+22*i,116-h)}>
          {px(0,0,23,h,'#303754')}{px(3,-4,13,4,C.lapis)}{px(1,2,18,h-2,['#6f526c','#435379','#43546a','#714e69'][i%4])}
          {px(1,2,18,2,'#df8978')}{px(19,2,2,h,'#37364e')}
          {seq(Math.floor((h-4)/8)*3).map(n=><g key={n}>{px(3+n%3*5,7+Math.floor(n/3)*8,3,3,(i+n)%4?C.navy:'#ffd488')}</g>)}
        </g>}):<>
        <path d="M-10 90h29v-6h8v-5h10v5h22v7h67v-7h19v7h7v5h69v-9h12v-6h35v8h78v38H-10z" fill="#336b61"/>
        {px(-10,107,350,26,'#83bcb1')}{seq(18).map(i=><g key={i}>{px((i*39+Math.floor(g/4))%359-11,109+i*5%20,13,1,'#e7e59c',.65)}</g>)}
      </>}
    </g>
    {city?<>{px(0,115,320,65,'#32394e')}{px(0,117,320,14,'#c87566')}{px(0,119,320,3,'#eda171')}
      {seq(15).map(i=><g key={i}>{px(i*25,117,2,16,'#85526a')}{px(i*25,141,13,2,'#cfa75f')}</g>)}
      {[17,299].map(x=><g key={x}>{px(x,51,4,72,C.ink)}{tile(x-6,42,16,17,C.ink,3)}{tile(x-4,44,12,11,C.yellow,2)}{px(x-2,45,6,9,C.cream)}</g>)}
    </>:<>
      <Tree x={19} y={121} s={1.44} g={g}/><Tree x={295} y={122} s={1} g={g}/>
      {px(0,126,320,55,'#477052')}{px(0,126,320,5,'#93bc53')}{px(0,136,320,12,'#be8359')}{px(0,138,320,7,'#ebb36e')}
      {seq(24).map(i=><g key={i}><g transform={st(i*31%320,125+(i*7)%12,1)}>
        {px(0,-4,2,4,'#245650')}{px(-1,-6,4,3,i%2?C.yellow:C.pink)}
      </g></g>)}
      {[0,1,2,3,4].map(i=><Item key={i} x={(g/3+i*93)%345-20} y={(g/4+i*57)%134} angle={g*2+i*70} kind="leaf" g={g} s={.28}/>)}
    </>}
    {px(0,0,320,180,C.navy,.12)}
  </g>
}
function Archive({g}:{g:number}){
  return <g>
    {px(0,0,320,180,'#422f41')}
    {seq(4).map(j=><g key={j} transform={st(0,2+33*j)}>
      {seq(36).map(i=>{
        const h=13+(i*17+j*3)%14;
        return <g key={i} transform={st(i*9,28-h)}>
          {px(0,0,8,h,['#9d5d50','#be915e','#505274','#386467','#814053'][(i*7+j)%5])}
          {px(1,1,6,2,C.yellow,.6)}{px(2,h-6,4,3,C.cream,.5)}{px(6,1,2,h-1,C.ink,.24)}
        </g>
      })}
      {px(0,28,320,5,'#261d35')}{px(0,28,320,2,C.brass)}
    </g>)}
    {[5,84,160,237,312].map(x=><g key={x}>{px(x-5,0,11,157,C.ink)}{px(x-3,0,7,158,'#85444b')}{px(x-2,0,2,151,C.brass)}</g>)}
    {px(0,0,320,180,C.ink,.47)}
    {[34,275].map(x=><g key={x}>
      {px(x-1,0,2,22,C.ink)}{tile(x-12,18,24,15,C.ink,4)}{tile(x-10,19,20,10,C.brass,3)}
      {px(x-10,28,20,3,C.yellow)}{px(x-5,31,10,3,C.light)}
      <path d={'M'+(x-10)+' 31h20l42 99h-104z'} fill="#ffd989" opacity=".1"/>
    </g>)}
    {seq(16).map(i=><Spark key={i} f={g+i*14} x={i*43%320} y={35+(i*7+Math.floor(g/4))%103} s={.38} c={C.paper}/>)}
  </g>
}
function Sky({g}:{g:number}){
  return <g>
    {seq(9).map(i=><g key={i}>{px(0,20*i,320,20,['#0b1730','#112047','#1a2656','#252e63','#3c3870','#69476e','#995c77','#c17875','#d68b6a'][i])}</g>)}
    {seq(36).map(i=><Spark key={i} x={i*71%320} y={7+i*37%84} s={i%4?.32:.6} f={g+i*13} c={i%2?C.cream:C.ice}/>)}
    <g transform={st(250,42+round(Math.sin(g*.025)*3))}>
      {tile(-24,-24,48,48,'#956595',14)}{tile(-19,-24,39,37,'#e49799',11)}
      <g transform="rotate(-18)">{px(-46,-2,92,5,C.cream)}{px(-36,3,74,2,C.brass)}</g>
    </g>
    {seq(24).map(i=><g key={i}>{px(i*15,103-(i*53%24),15,80,'#1c2444')}{px(i*15+1,115-(i*43%19),15,70,C.ink)}</g>)}
    {[14,298].map((x,i)=><g key={i} transform={st(x,116)}>
      {px(-4,-30,8,46,C.grey)}{px(-7,-19,14,5,C.cream)}<g transform={'rotate('+(i?29:-26)+')'}>
        {tile(-13,-50,49,14,C.ink,3)}{px(-12,-48,46,9,C.metal)}{px(24,-52,12,17,C.lapis)}{px(32,-49,4,11,C.ice)}
      </g></g>)}
    <Bench y={135}/>
  </g>
}
function Classroom({g}:{g:number}){
  return <g>{px(0,0,320,180,'#815949')}{px(0,5,320,122,'#c79569')}
    {tile(18,10,284,106,C.ink,4)}{px(20,12,280,101,C.gold)}{px(23,15,274,95,'#1a4a46')}
    {seq(9).map(i=><g key={i}>{px(30,26+i*9,255,1,C.ice,.085)}</g>)}
    <path d="M32 64V25M32 64H93 M38 55L52 37L66 49L88 29 M232 74L267 24L287 74Z" stroke={C.mint} opacity=".62" strokeWidth="1.3" fill="none"/>
    {px(190,106,21,3,C.paper)}{px(218,102,23,7,C.brass)}
    <Item kind="globe" g={g} x={21} y={117} s={1.3} angle={-18}/>
    {px(0,0,320,180,C.ink,.16)}<Bench y={136}/>
  </g>
}
function MachineRoom({g}:{g:number}){
  return <g>{px(0,0,320,180,C.abyss)}
    {seq(7).map(i=><g key={i} transform={st(46*i,5)}>
      {tile(0,0,44,131,C.lake,3)}{px(2,2,40,125,C.navy)}
      {seq(9).map(j=><g key={j} transform={st(3,5+j*13)}>
        {px(0,0,38,11,C.edge)}{px(3,3,21,5,C.ink)}{px(26,3,3,3,(i+j+Math.floor(g/6))%5?C.teal:C.mint)}
        {px(31,3,3,3,j%4?C.ice:C.yellow)}
      </g>)}
    </g>)}
    {px(0,0,320,155,C.ink,.44)}<Bench y={134}/>
  </g>
}
export function Background({frame}:{frame:Frame}){
  const {g,shot}=frame;
  switch(shot.place){
    case 'sky':return <Sky g={g}/>;
    case 'classroom':return <Classroom g={g}/>;
    case 'server':return <MachineRoom g={g}/>;
    case 'garden':case 'city':return <Landscape g={g} city={shot.place==='city'}/>;
    case 'lab':return <><Wall g={g}/>{[27,285].map((x,i)=><g key={x}>
      <Gear x={x} y={62} g={g} r={25} c={C.teal}/><Gear x={x+(i?-20:20)} y={91} g={g} r={13} reverse/>
    </g>)}{px(0,0,320,180,C.ink,.17)}<Bench y={135}/></>;
    case 'library':return <><Archive g={g}/><Bench y={134}/></>;
    default:return <><PanelRoom g={g} dawn={shot.scene==='wrap'?.99:.35} pan={round(3*Math.cos(g*.02))}/><Bench y={134}/></>;
  }
}
