import {searchExample} from '../../shared/demonstration';
import {DiagramDemo,demoNames} from './DiagramDemo';
import React,{useId} from 'react';
import {interpolate} from 'remotion';
import {FPS,textWidth,type Film} from '../../shared/pixel';
import {graphicNames,inferGraphic} from '../../shared/diagrams';
import {artNames,type Art} from '../../shared/reference';
import {Illustration,many,type Palette} from './diagrams';

const base:Record<Art,Palette>={
  science:{paper:'#0a162b',panel:'#122841',ink:'#f0f7ff',muted:'#99b7d5',accent:'#60e5c3',second:'#68b7ff',warm:'#ffc35d',soft:'#223d5b',mono:false},
  lesson:{paper:'#f2f5fb',panel:'#ffffff',ink:'#182e54',muted:'#657998',accent:'#305cde',second:'#198271',warm:'#dc8443',soft:'#d9e6ff',mono:false},
  ink:{paper:'#faf8ee',panel:'#fffdf6',ink:'#242726',muted:'#60645e',accent:'#212421',second:'#51534b',warm:'#353832',soft:'#deded4',mono:true},
  clean:{paper:'#f6f9f5',panel:'#ffffff',ink:'#14382f',muted:'#487569',accent:'#087655',second:'#286e94',warm:'#b67b2d',soft:'#dceee7',mono:false},
  pixel:{paper:'#14162a',panel:'#222d4c',ink:'#fff5d9',muted:'#a6b5d1',accent:'#86efc9',second:'#89cdf7',warm:'#ffcc76',soft:'#36456a',mono:false},
};
function palette(style:Art,accent?:string){
  const colors=base[style];
  if(!accent||colors.mono||!/^#[0-9a-f]{6}$/i.test(accent))return colors;
  const rgb=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16));
  const light=(rgb[0]*.299+rgb[1]*.587+rgb[2]*.114);
  const dark=style==='pixel'||style==='science';
  const blend=dark&&light<167?(167-light)/(255-light):!dark&&light>113?1-113/light:0;
  return {...colors,accent:'rgb('+rgb.map(n=>Math.round(n*(1-blend)+(dark?255:0)*blend)).join(',')+')'};
}
const fit=(text:string,width:number,max:number)=>Math.min(max,width/Math.max(1,textWidth(text)));
const ramp=(f:number,start:number,end:number)=>interpolate(f,[start,Math.max(start+.01,end)],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
function titleParts(input:string){
  if(textWidth(input)<=8)return [input];
  const parts=Array.from(new Intl.Segmenter('zh',{granularity:'word'}).segment(input),v=>v.segment);
  const count=Math.min(3,Math.max(2,Math.ceil(textWidth(input)/10)));
  const result:string[]=[];
  while(parts.length&&result.length<count-1){
    const goal=textWidth(parts.join(''))/(count-result.length);
    let row='';
    while(parts.length&&(!row||textWidth(row)+textWidth(parts[0])*.5<goal||/^[！？。，!?. ]/.test(parts[0])))row+=parts.shift();
    if(row.trim())result.push(row.trim());
  }
  if(parts.length)result.push(parts.join('').trim());
  return result.filter(Boolean);
}
function Backdrop({style,c,id,t}:{style:Art;c:Palette;id:string;t:number}){
  const night=style==='science',ink=style==='ink',pixel=style==='pixel';
  return <>
    <rect width={1280} height={720} fill={c.paper}/>
    <defs>
      <radialGradient id={id+'-halo'}><stop stopColor={c.second} stopOpacity=".21"/><stop offset="1" stopColor={c.second} stopOpacity="0"/></radialGradient>
      <pattern id={id+'-grid'} width={ink?32:48} height={ink?32:48} patternUnits="userSpaceOnUse">
        <path d={ink?'M0 31H32':pixel?'M0 0H48V48H0Z':'M0 0H48 M0 0V48'} stroke={c.muted} strokeWidth={ink?1.4:1} fill="none"/>
        {night&&<circle r="2" fill={c.muted}/>}
      </pattern>
    </defs>
    {style!=='clean'&&style!=='lesson'&&<rect width="1280" height="720" opacity={ink?.14:.09} fill={'url(#'+id+'-grid)'}/>}
    {night&&<>
      <ellipse cx={895+Math.sin(.8*t)*38} cy={326} rx="575" ry="490" fill={'url(#'+id+'-halo)'}/>
      {many(74).map(i=><circle key={i} r={i%7===0?2.1:1.1} cx={(i*133.27)%1275} cy={(i*307.71)%680} fill={c.ink} opacity={.21+.16*Math.sin(t*1.7+i)}/>)}
    </>}
    {ink&&<path d="M57 0V720 M62 0V720" stroke={c.muted} opacity=".28" strokeWidth="1.5"/>}
    {style==='lesson'&&<><rect width="1280" height="11" fill={c.accent}/><rect x="524" y="120" width="700" height="453" rx="24" fill={c.panel}/></>}
    {style==='clean'&&<><circle cx="899" cy="344" r="287" fill={c.soft} opacity=".48"/><circle cx="899" cy="344" r="256" fill="none" stroke={c.accent} opacity=".12" strokeWidth="1.5" strokeDasharray="2 11"/></>}
  </>;
}

export function DiagramFrame({film,index,f,poster=false}:{film:Film;index:number;f:number;poster?:boolean}){
  const id='art'+useId().replace(/[^a-zA-Z0-9]/g,'');
  const shot=film.shots[index],g=f+shot.from,style=film.visual??'pixel',c=palette(style,film.accent);
  const t=g/FPS,u=poster?.66:ramp(f,0,shot.frames-1);
  const phase=poster?1:ramp(f,shot.second-6,shot.second+11);
  const fade=poster?1:ramp(f,-2,Math.min(13,shot.frames*.2));
  const hero=poster||index===0;
  const title=hero?film.title:shot.title;
  const rows=titleParts(title);
  const size=Math.min(hero?70:64,...rows.map(row=>fit(row,414,84)));
  const kind=inferGraphic(shot,film.title),demo=film.demonstrations?.[index];
  const tag=demo?demoNames[demo.kind]:graphicNames[kind];
  const subtitle=film.captions.find(s=>s.startMs<=1000*g/FPS&&s.endMs>1000*g/FPS)?.text;
  const name=style==='pixel'?'像素实验室':artNames[style];
  const mid=style==='ink'?96:76;
  const x=style==='lesson'?870:874,y=348;
  const scale=(style==='lesson'?.91:.953)*(1+(shot.camera==='push'?u*.035:shot.camera==='close'?.045:0));
  const num=(n:number)=>String(n).padStart(2,'0');
  const stroke=c.mono?3:2;
  return <svg viewBox="0 0 1280 720" width="100%" height="100%" role="img" aria-label={title+' · '+tag}
    style={{display:'block',fontFamily:c.mono?'"KaiTi","STKaiti","Microsoft YaHei",sans-serif':'"Microsoft YaHei","PingFang SC",sans-serif'}}
    shapeRendering={style==='pixel'?'crispEdges':'geometricPrecision'}>
    <Backdrop style={style} c={c} id={id} t={t}/>
    <g transform={'translate('+mid+' 60)'}>
      {many(3).map(i=><rect key={i} x={i*10} y={-10-i*5} width={7} height={18+i*5} rx={2} fill={c.accent}/>)}
      <text x={44} y={7} fill={c.ink} fontSize={23} fontWeight={700}>{'知帧'}</text>
      <text x={112} y={7} fill={c.muted} fontSize={21}>/　{name}</text>
    </g>
    <text x="1205" y="67" fontSize="22" letterSpacing="2" fontWeight="600" textAnchor="end" fill={c.muted}>{poster?'知识解说':num(index+1)+'   /   '+num(film.shots.length)}</text>
    <path d={'M'+mid+' 91H1205'} fill="none" stroke={c.muted} strokeWidth={1.6} opacity=".34"/>
    <g transform={'translate('+(mid+12*(1-fade))+' 0)'} opacity={.55+fade*.45}>
      <path d={c.mono?'M0 172q33 -6 74 -1m-73 6l79 -2':'M0 171h62'} stroke={c.accent} fill="none" strokeWidth={c.mono?3:6} strokeLinecap="round"/>
      <text x="88" y="179" fontSize="24" fontWeight="700" fill={c.accent}>{tag}</text>
      {rows.map((row,i)=><text key={i} y={317+size*.35+(i-(rows.length-1)*.5)*size*1.29}
        fontSize={size} fontWeight={800} fill={i===rows.length-1&&i>0?c.accent:c.ink}>{row}</text>)}
      {[shot.left,shot.right].map((label,i)=>{
        const active=poster||(!i?phase<.54:phase>=.54);
        return <g key={i} transform={'translate(1 '+(472+i*60)+')'} opacity={active?1:.6}>
          <rect x={0} y={-25} width={34} height={34} rx={c.mono?17:9} fill={active?c.accent:c.panel} stroke={active?c.accent:c.muted} strokeWidth={stroke}/>
          <text x={17} y={-1} fontSize={20} fontWeight={700} fill={active?c.paper:c.ink} textAnchor="middle">{i+1}</text>
          <text x={52} y={2} fontSize={fit(label,340,31)} fontWeight={active?700:500} fill={c.ink}>{label}</text>
          {active&&c.mono&&<path d={'M48 14q120 5 '+Math.min(340,textWidth(label)*31)+' -1'} fill="none" stroke={c.muted} strokeWidth="2"/>}
        </g>;
      })}
    </g>
    <g transform={'translate('+x+' '+(y+(1-fade)*17)+') scale('+scale+') translate(-360 -200)'} opacity={.33+.67*fade}>
      <defs><clipPath id={id+'-draw'}><rect x={-34} y={-54} width={798*(c.mono&&!poster?Math.min(1,.16+u*3.3):1)} height={510}/></clipPath></defs>
      <g clipPath={'url(#'+id+'-draw)'}>
        {demo?<DiagramDemo d={demo} c={c} f={poster?shot.frames+24:f}/>:
          <Illustration c={c} kind={kind} u={u} phase={phase} t={t} index={index} id={id} words={shot.lines.join('')} labels={[shot.left,shot.right]}
            search={kind==='lookup'?searchExample(film,index):undefined}/>}
      </g>
    </g>
    {!poster&&subtitle&&<g>
      <rect x="70" y="602" width="1140" height="82" rx={style==='pixel'?3:16} fill={c.panel} stroke={c.muted} strokeOpacity=".24" strokeWidth="1.5"/>
      <text x="640" y="657" textAnchor="middle" fill={c.ink} fontSize={fit(subtitle,1070,38)} fontWeight="600">{subtitle}</text>
    </g>}
    {!poster&&film.shots.map((s,i)=>{
      const length=1136*s.frames/film.frames,offset=72+1136*s.from/film.frames;
      return <g key={i}>
        <rect x={offset} y="700" width={Math.max(0,length-3)} height={4} fill={c.muted} opacity=".24"/>
        <rect x={offset} y="700" width={Math.max(0,length-3)*ramp(g,s.from,s.from+s.frames)} height={4} fill={c.accent}/>
      </g>;
    })}
  </svg>;
}
