import React,{useId} from 'react';
import {C,Bits,Txt,px,seq,st,spin,ease,part,round,tile} from './art';

export const night={gold:'#ffdf9e',pale:'#fff2d4',ink:'#17182d',dark:'#111528',mint:'#94e6ce',red:'#ff9788',
  paper:'#ffe6b7',rust:'#7d3e42',coffee:'#67404a',slate:'#26293f',edge:'#655a69',muted:'#b4bbcc'};

// Local coordinates use the spine as x=0. Two visible page stacks, a ribbon
// and a hinged leaf stay in the same coordinate system for every shot.
function Spread({page,highlight,focus,inspect}:{page?:number;highlight:number;focus:boolean;inspect:boolean}){
  const n=night;
  return <>
    <path d="M-76-33H-5L0-30L5-33H76L81 38H7L3 41H-3L-7 38H-81Z" fill="#562c41" stroke={n.ink} strokeWidth={4}/>
    <path d="M-76-33H-5L0-30L5-33H76L81 36H7L3 39H-3L-7 36H-81Z" fill="#ae5053"/>
    {[-1,1].map(side=><g key={side} transform={'scale('+side+' 1)'}>
      <path d="M0-27L10-33H73L78 33H10L0 37Z" fill="#bd826a"/>
      {seq(3).map(i=><path key={i} transform={st(0,-i*2)} d="M0 34L10 30H77" stroke="#ffe1a7" fill="none"/>)}
      <path d="M0-29L10-35H71L77 26H11L0 30Z" fill={side<0?'#f8d9a9':'#ffebbf'}/>
      <path d="M0-30L6-33L10-35H71V-33H11L1-28Z" fill="#fff3cf"/>
      <path d="M0-29L8-34L9 26L0 30Z" fill={side<0?'#db9c79':'#e2ae83'}/>
      <path d="M2-29L5-31V27L2 28Z" fill="#b67866" opacity=".35"/>
    </g>)}
    {px(-1,-29,2,60,'#874a50')}
    <path d="M-62-36h8v17l-4-3-4 3z" fill="#b44a4c"/>{px(-61,-35,2,11,'#eb7756')}
    {px(-49,-26,23,3,n.coffee,.78)}
    {[44,47,37,42,46,29].map((w,i)=><g key={i}>
      {i===2&&px(-64,-6,round(50*highlight),7,'#ffb131')}
      {px(-61,-15+i*6,w,2,i===2&&highlight>.4?'#7e3924':'#ab7462')}
      {i!==5&&px(-61+w-8,-15+i*6,2,2,'#f6d6a7')}
    </g>)}
    {!page?<>{[33,46,43,35,45,29,43].map((w,i)=><g key={i}>{px(16,-24+i*6,w,2,'#b28066')}</g>)}</>:
      <>
        <Txt x={40} y={-21} sz={9} c={n.coffee}>末页</Txt>
        {px(17,-13,46,1,'#bd8769')}
        {focus&&px(16,-7,48,27,'#fac35d',.75)}
        <Bits v={String(page)} x={40} y={6} s={inspect?Math.min(2,22/(String(page).length*6-1)):Math.min(3.3,47/(String(page).length*6-1))} c={n.rust}/>
      </>}
  </>
}

// A rotating sheet with curved corners. The tip travels on an arc, and the
// visible face and its ink foreshorten as it passes over the binding.
function Leaf({u}:{u:number}){
  if(u<=0||u>=1)return null;
  const angle=Math.PI*ease(u,0,1),dx=Math.cos(angle),lift=Math.sin(angle);
  const x=(a:number)=>round(a*dx),y=(a:number)=>round(-a*lift);
  const tip=x(71),bottom=x(76),top=-35+y(12),low=26+y(19);
  const curve=(a:number,b:number)=>x(a)+' '+(b+y(a*.31));
  const d='M0 -29 Q'+curve(33,-38)+' '+tip+' '+top+' L'+bottom+' '+low+' Q'+curve(34,24)+' 0 30Z';
  return <g>
    <path d={d} fill="#642933" transform={st(5*lift,6*lift)} opacity={lift*.2}/>
    <path d={d} fill={dx>=0?'#fff3ce':'#efbc8a'} stroke="#af755a" strokeWidth={1}/>
    {seq(5).map(i=><path key={i} d={'M'+x(14)+' '+(-16+6*i+y(5))+'Q'+curve(37,-18+6*i)+' '+x(60-i%3*5)+' '+(-16+6*i+y(14))} fill="none" stroke="#a06c5b" opacity={Math.abs(dx)*.66} strokeWidth="2"/>)}
    <path d={'M0-29Q'+curve(33,-38)+' '+tip+' '+top} fill="none" stroke="#fff8d6" strokeWidth="1.5"/>
  </g>
}

export function PageBook({x,y,s=1,page,flip=1,scan=-1,highlight=0}:{
  x:number;y:number;s?:number;page?:number;flip?:number;scan?:number;highlight?:number;
}){
  const id='folio'+useId().replace(/[^a-zA-Z0-9]/g,'');
  const p=ease(scan,.48,.93);
  const cx=round(-52+23*ease(scan,0,.45)+69*p),cy=round(-2+8*p-10*Math.sin(p*Math.PI));
  const paper=<Spread page={flip>.88?page:undefined} highlight={highlight} focus={scan>=.81} inspect={scan>=0}/>;
  return <g transform={st(x,y,s)}>
    {tile(-83,24,168,19,'#0a0c20',7,.5)}
    {paper}
    {seq(4).map(i=><Leaf key={i} u={part(flip,i*.18,i*.18+.46)}/>)}
    {scan>=0&&<g opacity={ease(scan,0,.07)}>
      <defs><clipPath id={id}><circle cx={cx} cy={cy} r="21"/></clipPath></defs>
      <g transform={st(cx,cy)+' '+spin(-36)}>
        {tile(-5,17,11,31,C.ink,3)}{tile(-3,20,7,26,'#995041',2)}
        {px(-2,22,2,22,'#ef9971')}{px(-4,22,9,5,C.yellow)}{px(-4,40,9,3,'#d6784b')}
      </g>
      <g clipPath={'url(#'+id+')'}>
        <g transform={st(cx,cy,1.27)+' '+st(-cx,-cy)}>{paper}</g>
        <circle cx={cx} cy={cy} r="21" fill="#abeafa" opacity=".11"/>
      </g>
      <circle cx={cx} cy={cy} r="20" stroke={C.ink} strokeWidth={6} fill="none"/>
      <circle cx={cx} cy={cy} r="20" stroke="#e99859" strokeWidth={3} fill="none"/>
      <path transform={st(cx,cy)} d="M-19-6a20 20 0 0 1 22-14M-13-7l4-5" fill="none" stroke="#fff7d3" strokeWidth={2.5}/>
    </g>}
  </g>
}
