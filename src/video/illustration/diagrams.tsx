import React from 'react';
import type {searchExample} from '../../shared/demonstration';
import type {Graphic} from '../../shared/diagrams';

export type Palette={paper:string;panel:string;ink:string;muted:string;accent:string;second:string;warm:string;soft:string;mono:boolean};
export const many=(n:number)=>Array.from({length:n},(_,i)=>i);
const PI=Math.PI;
const limit=(v:number)=>Math.min(1,Math.max(0,v));
const move=(v:number)=>{const t=limit(v);return t*t*(3-2*t)};
const at=(x:number,y:number,s=1)=>'translate('+x+' '+y+') scale('+s+')';
type Context={c:Palette;u:number;t:number;phase:number;index:number;id:string;words:string;labels:[string,string];search?:ReturnType<typeof searchExample>};

function Sun({c,t,r}:{c:Palette;t:number;r:number}){
  return <g>
    {[1.75,1.42,1.18].map((mult,i)=><circle key={i} r={r*mult} fill={c.warm} opacity={.04+.03*i}/>)}
    <g transform={'rotate('+t*3+')'} stroke={c.warm} strokeWidth={4} strokeLinecap="round">
      {many(18).map(i=><path key={i} transform={'rotate('+i*20+')'} d={'M0 -'+(r+11)+'v-'+(i%2?9:15)}/>)}
    </g>
    <circle r={r} fill={c.mono?c.paper:c.warm} stroke={c.warm} strokeWidth={3}/>
    <path d={'M-'+r*.65+' 0Q-'+r*.6+' -'+r*.6+' 0 -'+r*.68} fill="none" stroke={c.mono?c.ink:'#ffffff'} opacity=".66" strokeWidth={5} strokeLinecap="round"/>
  </g>
}
function Earth({c,t,id,a}:{c:Palette;t:number;id:string;a:number}){
  return <g>
    <defs><clipPath id={id+'-earth'}><circle r="65"/></clipPath></defs>
    <circle r={71} fill="none" stroke={c.second} strokeWidth={2} opacity=".5"/>
    <circle r={65} fill={c.mono?c.paper:c.second} stroke={c.ink} strokeWidth={2}/>
    <g clipPath={'url(#'+id+'-earth)'}>
      <g transform="rotate(23.4)">
        {many(3).map(i=><g key={i} transform={at(179*(i-1)+(t*13)%179-70,0)}>
          <path d="M3-45L26-53L50-36L45-21L31-15L37-7L26 2L12-8L2-26Z M31 5L48 6L57 15L45 40L40 52L33 24L24 14Z M65-32L82-54L118-42L141-47L164-22L142-6L123-3L113 12L92-4L83 1L68-3Z M84 1L102 13L89 38L72 17L66 4Z M135 23L155 12L166 28L141 34Z" fill={c.mono?'none':c.accent} stroke={c.mono?c.ink:'none'} strokeWidth={2}/>
        </g>)}
        <path d="M-70 0H70 M-70 -25H70 M-70 25H70" stroke={c.paper} strokeWidth={1.6} opacity=".7" strokeDasharray="5 4"/>
      </g>
      <g transform={'rotate('+a+')'}><path d="M0 -65 A65 65 0 0 1 0 65Z" fill="#0f1d35" opacity={c.mono?.16:.48}/></g>
    </g>
    <path transform="rotate(23.4)" d="M0 -94V94" stroke={c.ink} strokeDasharray="7 5" strokeWidth={3}/>
    <circle cx={35} cy={-81} r="5" fill={c.ink}/>
  </g>
}
function Orbit({c,t,u,index,id}:Context){
  const angle=(index%4)*PI/2+.18+u*1.1;
  const x=274*Math.cos(angle),y=119*Math.sin(angle);
  return <g transform="translate(360 198)">
    <ellipse rx={274} ry={119} fill="none" stroke={c.muted} strokeDasharray="8 9" strokeWidth={2.5}/>
    {many(4).map(i=><circle key={i} cx={274*Math.cos(i*PI/2)} cy={119*Math.sin(i*PI/2)} r="7" stroke={c.accent} strokeWidth="2" fill={c.panel}/>)}
    <Sun c={c} t={t} r={49}/>
    <g transform={'rotate('+Math.atan2(y,x)*180/PI+')'} stroke={c.warm} strokeWidth={2}>
      {[-18,0,18].map(j=><path key={j} d={'M54 '+j+'H'+(Math.hypot(x,y)-58)} strokeDasharray="7 6" strokeDashoffset={-t*35}/>)}
    </g>
    <g transform={at(x,y,.87+.14*Math.sin(angle))}><Earth c={c} id={id} t={t} a={Math.atan2(y,x)*180/PI}/></g>
  </g>
}
function Cache({c,phase,t,u,words}:Context){
  const save=/留一份|留个副本|放在手边|保存副本|这份能反复/.test(words);
  const revalidate=/过期|服务器有没有更新|内容变了|新版本/.test(words);
  const local=!save&&!revalidate&&/本地读|直接读取|仍然有效|复用|少跑|省下|不用重新|不用再/.test(words);
  const first=!local&&!save&&!revalidate&&/第一次|首次|请求网页|重新下载/.test(words);
  const travel=move((u-.09)*1.55);
  const hint=local?'本地读取':save?'保存副本':revalidate?'检查更新':first?'请求资源':'网络传输';
  const target=local?200:560;
  const flight=move((u-.08)*1.38),tx=200+(target-200)*(1-Math.abs(2*flight-1));
  return <g strokeLinecap="round" strokeLinejoin="round">
    <g transform={at(53,62)}>
      <rect width={242} height={180} rx={17} fill={c.panel} stroke={c.ink} strokeWidth="5"/>
      <path d="M0 34H242" stroke={c.ink} strokeWidth="4"/>
      {[c.warm,c.second,c.accent].map((v,i)=><circle key={i} cx={18+i*16} cy={17} r={4.4} fill={v}/>)}
      <rect x={21} y={54} width={91} height={71} rx={5} fill={c.soft}/>
      <path d="M25 117L56 84L73 102L86 90L108 117Z" fill={c.accent} opacity={.34+phase*.66}/>
      <circle cx="87" cy="72" r="10" fill={c.warm}/>
      {[75,62,78].map((w,i)=><rect key={i} x={133} y={61+i*21} width={w} height={9} rx={4} fill={i?c.muted:c.ink} opacity={i?.62:1}/>)}
      <rect x={22} y={143} width={196} height={11} rx={4} fill={c.soft}/>
      <rect x={22} y={143} width={194*(local?1:move(u*1.22))} height={11} rx={4} fill={c.accent}/>
      <path d="M120 180V212M77 212H163" stroke={c.ink} strokeWidth={8}/>
      <g transform={at(157,198,save?1:.85)} opacity={first?.14:1}>
        <path d="M0 8Q0 0 9 0H42L57 13H118V87H0Z" fill={c.panel} stroke={c.warm} strokeWidth={5}/>
        <rect x={18} y={save?-70+87*travel:local?22-94*travel:22-14*phase} width={84} height={52} rx={6} fill={c.accent}/>
        <path d="M2 35H126L114 89H-5Z" fill={c.warm} stroke={c.panel} strokeWidth={3}/>
        <path d="M47 57h24" stroke={c.paper} strokeWidth={5}/>
      </g>
    </g>
    <g opacity={local?.28:save?.16:1}>
      <path d="M300 153H520" stroke={c.second} strokeWidth="4" strokeDasharray="8 12" strokeDashoffset={local?0:-t*17}/>
      {many(3).map(i=><g key={i} transform={at(515,78+64*i)}>
        <rect width={165} height={55} rx={12} fill={c.panel} stroke={c.second} strokeWidth={4}/>
        <path d="M22 18V37 M34 18V37 M46 18V37 M58 18V37" stroke={c.ink} strokeWidth={5}/>
        <circle cx={139} cy={28} r="7" fill={i===(Math.floor(t*3)%3)?c.warm:c.accent}/>
      </g>)}
    </g>
    <g transform="translate(408 80)">
      <rect x="-75" y="-24" width="150" height="47" fill={c.panel} stroke={local||save?c.warm:c.accent} strokeWidth="2.5" rx="18"/>
      <text textAnchor="middle" y="8" fontSize="24" fontWeight="bold" fill={c.ink}>{hint}</text>
    </g>
    {save?<g transform={at(380,231,.75+travel*.25)}>
      <circle r="35" fill={c.warm}/><path d="M-15 1l11 11 22-24" fill="none" stroke={c.paper} strokeWidth={7}
        strokeDasharray="50" strokeDashoffset={50*(1-travel)}/>
    </g>:local?<path d="M261 255Q413 214 307 149L331 148M307 149L314 175" fill="none" stroke={c.accent} strokeWidth={6} strokeDasharray="290" strokeDashoffset={290*(1-travel)}/>:
      <g transform={at(tx,153,limit(Math.sin(flight*PI)*4))}><rect x={-19} y={-15} width={38} height={30} rx={5} fill={c.accent} stroke={c.panel} strokeWidth={3}/><path d="M-13 -7L0 3L13-7" stroke={c.paper} strokeWidth="3" fill="none"/></g>}
    <g fontSize="23" fontWeight="bold" fill={c.ink} textAnchor="middle"><text x="160" y="354">浏览器</text><text x="599" y="354" opacity={local?.5:1}>服务器</text></g>
  </g>
}
function Sensor({c,t,phase,words}:Context){
  const light=/天亮|白天|清晨|阳光充足/.test(words)?1-phase:phase;
  return <g>
    <path d="M20 316L20 176H88V116H141V222H182V148H246V268H285V220H327V336H20Z M430 336V233H490V145H543V95H612V234H693V336Z" fill={c.soft}/>
    {many(5).map(i=><g key={i}>{many(4).map(j=><rect key={j} x={551+(j%3)*18} y={120+i*28} width={9} height={13} fill={c.warm} opacity={light*(.25+.6*((i+j*2)%3)/2)}/>)}</g>)}
    <g transform={at(112,57+light*70,.72)} opacity={1-light}><Sun c={c} t={t} r={38}/></g>
    <g transform={at(167,63)} opacity={light}><path d="M0 -31A32 32 0 1 0 29 17Q-12 22 0-31" fill={c.warm}/></g>
    <path d="M26 335H694M315 334V100Q315 54 360 54H440" stroke={c.ink} strokeWidth={10} strokeLinecap="round" fill="none"/>
    <path d="M399 92L265 331H656L474 92Z" fill={c.warm} opacity={light*.21}/>
    <ellipse cx={454} cy={332} rx={195} ry={23} fill={c.warm} opacity={light*.45}/>
    <path d="M386 92Q386 52 437 52Q487 52 487 92Z" fill={c.panel} stroke={c.ink} strokeWidth={5}/>
    <ellipse cx={437} cy={95} rx={33} ry={10} fill={c.warm} opacity={.25+.75*light}/>
    {[17,35,61,91].map(r=><circle key={r} cx={437} cy={96} r={r} fill={c.warm} opacity={.14*light}/>)}
    <rect x={292} y={138} width={46} height={68} rx={8} fill={c.panel} stroke={c.accent} strokeWidth={5}/>
    <circle cx={315} cy={160} r={10} fill={light>.5?c.warm:c.second}/>
    <path d="M303 185H327 M303 194H327" stroke={c.ink} strokeWidth={3}/>
    <path d="M281 166H238L186 207" fill="none" stroke={c.accent} strokeWidth={3}/>
    <rect x={63} y={206} width={152} height={48} rx={24} fill={c.panel} stroke={c.accent} strokeWidth={2}/>
    <text x={139} y={238} textAnchor="middle" fontSize={23} fontWeight={700} fill={c.ink}>光线传感器</text>
  </g>
}
function Lookup({c,u,search}:Context){
  if(!search)return <g textAnchor="middle">
    {['左半区间','中间项','右半区间'].map((label,i)=><g key={label} transform={at(126+i*234,188)}>
      <rect x="-104" y="-54" width="208" height="108" rx="12" fill={i===1?c.accent:c.panel} stroke={c.muted} strokeWidth="2"/>
      <text y="12" fontSize="33" fontWeight="700" fill={i===1?c.paper:c.ink}>{label}</text>
    </g>)}
    <path d={'M360 '+(43+24*move(u))+'V114M346 100L360 114L374 100'} stroke={c.accent} strokeWidth="5" fill="none"/>
    <text x="360" y="325" fontSize="34" fill={c.ink}>比较目标和中间项，再缩小范围</text>
  </g>;
  const {steps,low,high,needle,selected}=search,n=high-low+1;
  const s=selected??Math.min(steps.length-1,Math.floor(u*steps.length));
  const {left,right,mid}=steps[s],gap=Math.min(95,660/n),width=gap-5;
  const x=(v:number)=>360+(v-(low+high)/2)*gap;
  const missing=s===steps.length-1&&mid!==needle;
  return <g textAnchor="middle">
    <text x="358" y="61" fontSize="28" fontWeight="600" fill={c.muted}>有序数列 · 目标 {needle}</text>
    {many(n).map(i=>{
      const v=low+i,active=v>=left&&v<=right,pick=v===mid;
      return <g key={i} transform={at(x(v),190+(active?0:22))} opacity={active?1:.28}>
        <rect x={-width/2} y="-31" width={width} height="62" rx={8} stroke={pick?c.accent:c.muted} strokeWidth={pick?4:1.7} fill={pick?c.accent:c.panel}/>
        <text fontSize={Math.min(27,width*1.4/String(v).length)} y="8" fill={pick?c.paper:c.ink} fontWeight="bold">{v}</text>
        {pick&&<path d="M0-98V-49M-13 -62L0-49L13-62" stroke={c.accent} strokeWidth={4} strokeLinecap="round" fill="none"/>}
      </g>
    })}
    <path d={'M'+(x(left)-width/2)+' 248v19h'+((right-left)*gap+width)+'v-19'} strokeWidth={4} stroke={c.accent} fill="none"/>
    <text x="360" y="335" fontSize="30" fontWeight="bold" fill={c.ink}>{mid===needle?'命中目标 '+needle:missing?'范围已空，未找到 '+needle:
      mid+' '+(mid<needle?'＜':'＞')+' '+needle+'　'+(mid<needle?'向右查找':'向左查找')}</text>
  </g>
}
function Cycle({c,t}:Context){
  return <g>
    <g transform={at(91,77)}><Sun c={c} t={t} r={40}/></g>
    <path d="M280 325L400 206L459 249L531 148L706 321Z" fill={c.soft} stroke={c.muted} strokeWidth="3"/>
    <path d="M486 210L531 148L603 221L545 203L525 221Z" fill={c.paper} stroke={c.muted} strokeWidth="2"/>
    <path d="M13 320Q81 288 162 314T321 315L351 367H13Z" fill={c.second} opacity=".32"/>
    {many(3).map(i=><path key={i} d={'M15 '+(310+i*20)+'q25 -10 50 0t50 0t50 0t50 0t50 0t50 0'} stroke={c.second} strokeWidth={3} fill="none"/>)}
    {many(12).map(i=>{
      const p=(t*.38+i/12)%1;
      return <circle key={i} cx={175+(i%4)*28+14*Math.sin(t*2+i)} cy={292-190*p} r={4+p*7} fill={c.accent} opacity={Math.sin(p*PI)}/>;
    })}
    <g transform={at(349+Math.sin(t*.9)*16,75)}>
      <path d="M-91 31C-141 30-126-42-76-26C-55-84 24-72 29-36C70-62 98-29 94-13C148-4 132 43 100 40Z" fill={c.panel} stroke={c.ink} strokeWidth={4}/>
      {many(18).map(i=><path key={i} d={'M'+(19+(i%6)*27)+' '+(48+((t*170+i*17)%130))+'l-8 18'} stroke={c.second} strokeLinecap="round" strokeWidth={5}/>)}
    </g>
    <path d="M181 253Q114 186 208 114L176 114M208 114L208 141 M579 266Q512 341 360 333L384 315M360 333L383 352" stroke={c.accent} strokeWidth="5" fill="none"/>
    <g fill={c.ink} fontSize="25" fontWeight="bold"><text x="58" y="219">蒸发</text><text x="533" y="102">降水</text></g>
  </g>
}
function Circuit({c,phase,t}:Context){
  return <g strokeWidth={5} stroke={c.ink} fill="none" strokeLinecap="round">
    <path d="M109 72H235M341 72H605V308H380M340 308H109V72"/>
    <path d="M109 72H235M341 72H605V308H380M340 308H109V72" strokeWidth={9} strokeDasharray="5 33" strokeDashoffset={-t*44} stroke={c.accent} opacity={limit((phase-.89)*10)}/>
    <path d="M339 289V327M377 271V345M395 283H415M405 273V293M300 283H318" stroke={c.second}/>
    <circle cx="605" cy="183" r={92} fill={c.warm} opacity={phase*.19} stroke="none"/>
    <circle cx="605" cy="183" r={52} fill={phase>.88?c.warm:c.panel}/>
    <path d="M572 150L638 216M638 150L572 216"/>
    <path d="M235 72L341 72" transform={'rotate('+(-32+32*phase)+' 235 72)'} stroke={c.accent} strokeWidth={7}/>
    <circle cx="235" cy="72" r="7" fill={c.paper}/><circle cx="341" cy="72" r="7" fill={c.paper}/>
    <text x="339" y="197" stroke="none" fill={c.ink} textAnchor="middle" fontSize="33" fontWeight="bold">{phase>.88?'电路闭合':'电路断开'}</text>
  </g>
}
function Wave({c,t,phase}:Context){
  return <g fill="none" strokeWidth={4}>
    <path d="M56 30V340H686M57 193H686" strokeDasharray="9 5" stroke={c.muted} opacity=".51" strokeWidth="2"/>
    {many(2).map(i=><g key={i} opacity={i?.33:1} stroke={i?c.second:c.accent}>
      <path d={many(155).map(j=>(j?'L':'M')+(59+j*4)+' '+(193+Math.sin(j*PI/39-t*3+i)*((i?57:85)+phase*30))).join(' ')}/>
      {many(14).map(j=><circle key={j} cx={59+j*44} cy={193+Math.sin(j*11*PI/39-t*3+i)*((i?57:85)+phase*30)} r="5" fill={c.panel}/>)}
    </g>)}
    <path d="M190 355H502M204 342L190 355L204 368M488 342L502 355L488 368" stroke={c.ink} strokeLinecap="round"/>
    <text x="346" y="338" textAnchor="middle" fontSize="22" fill={c.ink}>一个波长</text>
  </g>
}
function Plant({c,t,phase,words}:Context){
  const gold=/黄|秋天|减少/.test(words);
  return <g strokeWidth={4}>
    <g transform={at(117,94)}><Sun c={c} t={t} r={45}/></g>
    <path d="M164 130L274 198 M178 100L316 145 M170 158L270 233" stroke={c.warm} strokeDasharray="10 9" strokeDashoffset={-t*40} fill="none"/>
    <g transform={'rotate('+Math.sin(t*.8)*2+' 264 348)'}>
      <path d="M284 299Q217 56 540 46Q622 322 284 299Z" fill={c.mono?c.paper:gold&&phase>.5?c.warm:c.accent} stroke={c.ink}/>
      <path d="M223 371Q350 214 509 81 M330 256L438 234 M370 208L489 182M411 167L500 135M332 250L316 177M368 210L359 137M414 167L416 105" fill="none" stroke={c.ink} strokeLinecap="round"/>
    </g>
    {many(5).map(i=><circle key={i} cx={571+(i%2)*48} cy={306-((t*42+43*i)%252)} r={9+(i%3)*3} fill={c.panel} stroke={c.second} opacity={.3+.6*phase}/>)}
  </g>
}
function Network({c,t,phase}:Context){
  const groups=[3,5,4,2].map((n,i)=>many(n).map(j=>({x:72+191*i,y:198+(j-(n-1)/2)*69})));
  return <g>{groups.slice(0,-1).map((row,i)=><g key={i}>{row.map((v,j)=>
    <g key={j}>{groups[i+1].map((w,k)=>{
      const a=(t*.72+(j+k)*.16-i*.25)%1;
      const active=j===Math.floor(phase*3+i)%row.length||k===j;
      return <g key={k}><line x1={v.x} y1={v.y} x2={w.x} y2={w.y} stroke={active?c.second:c.muted} strokeWidth={active?3:1.6} opacity={active?.9:.36}/>
        {active&&a>0&&<circle cx={v.x+(w.x-v.x)*a} cy={v.y+(w.y-v.y)*a} r="6.5" fill={c.warm}/>}</g>;
    })}</g>)}</g>)}
    {groups.map((row,i)=><g key={i}>{row.map((v,j)=><g key={j} transform={at(v.x,v.y)}>
      <circle r={28} fill={c.accent} opacity={.12+Math.sin(t*4-i*2+j)*.08}/>
      <circle r="19" stroke={c.ink} fill={c.panel} strokeWidth={3}/><circle r="9" fill={i%2?c.accent:c.second}/>
    </g>)}</g>)}
  </g>
}
function Layers({c,u,t,phase,words}:Context){
  const retrieve=/查找|读取|检索|取出|调用|提取/.test(words);
  const d=retrieve?1-phase:phase;
  return <g stroke={c.ink} strokeWidth="3.5">
    {many(3).map(i=><g key={i} transform={at(258,255-i*68)}>
      <path d="M-188 0L0-62L188 0V28L0 94L-188 28Z" fill={c.panel}/>
      <path d="M-188 0L0-62L188 0L0 66Z" fill={i===2?c.second:c.soft}/>
      <path d="M0 66V94 M-140 27L-80 47" fill="none" strokeWidth="5"/>
      <circle cx={125} cy={36} r="6" stroke="none" fill={i===Math.floor(3.6*u)%3?c.warm:c.accent}/>
    </g>)}
    <path d="M335 75Q585 19 589 172" strokeDasharray="9 9" stroke={c.accent} strokeWidth="4" fill="none"/>
    <g transform={at(585-325*d,232-126*d-103*Math.sin(PI*d)+Math.sin(t*3)*4,1-.29*d)+' rotate('+(-5+d*7)+')'}>
      <rect x="-86" y="-110" width="170" height="218" rx="13" fill={c.panel}/>
      <rect x="-60" y="-81" width="64" height="20" rx="5" fill={c.accent} stroke="none"/>
      <path d="M-58 -27H55M-58 1H55 M-58 29H21" stroke={c.muted} strokeWidth="8" strokeLinecap="round"/>
      <path d="M9 69L25 84L55 53" stroke={c.accent} strokeWidth="9" fill="none" strokeLinecap="round"/>
    </g>
  </g>
}
function Filter({c,t,phase}:Context){
  const target=move(phase);
  return <g>
    {many(24).map(i=><g key={i} transform={at(106+i%6*98,68+Math.floor(i/6)*89)}>
      <rect x="-35" y="-30" width="70" height="60" rx={10} fill={i===10?c.accent:c.soft} stroke={i===10?c.ink:c.muted} strokeWidth={2.6}/>
      {i===10?<path d="M-15 2L-4 13L17-11" fill="none" stroke={c.paper} strokeWidth={7}/>:<path d="M-17 -6h33M-17 9h21" stroke={c.muted} strokeWidth={5} strokeLinecap="round"/>}
    </g>)}
    <g transform={at(198+(300*target)+Math.sin(t*3)*23*(1-target),248-91*target)}>
      <circle r="60" fill={c.accent} opacity=".18"/>
      <circle r="64" strokeWidth={10} stroke={c.ink} fill="none"/>
      <path d="M46 46L122 122" strokeWidth={26} stroke={c.ink} strokeLinecap="round"/>
      <path d="M-43 -12Q-38 -37 -12 -42" strokeWidth={6} stroke={c.paper} strokeLinecap="round" fill="none"/>
    </g>
  </g>
}
function Flow({c,t,phase,u}:Context){
  return <g strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
    <path d="M110 200H610" stroke={c.muted} strokeDasharray="9 9" strokeDashoffset={-t*30}/>
    {many(3).map(i=><g key={i} transform={at(112+i*248,200)}>
      <rect x="-86" y="-99" width="172" height="198" rx="29" fill={c.panel} stroke={i===1?c.second:c.accent}/>
      {i===0?<g>{many(3).map(j=><path key={j} d={'M-41 '+(j*33-32)+'h'+(j===2?50:84)} stroke={c.ink} strokeWidth="12"/>)}</g>:
        i===1?<g transform={'rotate('+t*22+')'}>
          {many(8).map(j=><rect key={j} x="-10" y="-60" width="20" height="35" rx="5" transform={'rotate('+j*45+')'} fill={c.accent}/>)}
          <circle r={44} fill={c.accent}/><circle r={20} fill={c.panel}/>
        </g>:<g opacity={.18+phase*.82}><circle r="56" fill={c.soft} stroke={c.accent}/>
          <path d="M-25 1L-6 20L30 -20" stroke={c.ink} strokeWidth="10" fill="none"/></g>}
    </g>)}
    {[0,1].map(j=><path key={j} d={'M'+(228+j*248)+' 182l19 18-19 18'} fill="none" stroke={c.accent} strokeWidth={7}/>)}
    <circle cy="89" cx={112+496*move(u)} r={11} fill={c.warm}/>
  </g>
}
function Versus({c,phase,labels,words}:Context){
  // No measured series means no chart. Use the editor's real labels, then reveal
  // the matching spoken fragments if there are two concise sides to compare.
  const parts=words.split(/[，,。！？；;]+/).map(t=>t.trim()).filter(Boolean);
  const quotes=parts.length===2&&parts.every(p=>p.length<=19)?parts:[];
  return <g textAnchor="middle">
    {labels.map((label,i)=>{
      const color=i?c.accent:c.second;
      const reveal=i?phase:1,quote=quotes[i]&&quotes[i]!==label?quotes[i]:'';
      return <g key={i} transform={at(360,102+193*i+(1-reveal)*20)} opacity={i?.12+.88*reveal:1-phase*.23}>
        <rect x={-324} y={-73} width={648} height={146} rx={19} fill={c.panel} stroke={color} strokeWidth={3}/>
        <path d="M-298 -41V41" stroke={color} strokeWidth="8" strokeLinecap="round"/>
        <text y={quote?-5:17} fontSize={Math.min(49,535/label.length)} fontWeight={800} fill={color}>{label}</text>
        {quote&&<text y={42} fontSize={Math.min(29,554/quote.length)} fill={c.ink}>{quote}</text>}
      </g>
    })}
  </g>
}
function Steps({c,u}:Context){
  return <g>{many(3).map(i=><g key={i} transform={at(48+i*188,236-i*84)}>
    <rect width="244" height="101" rx="15" fill={c.panel} stroke={c.muted} strokeWidth="2"/>
    <rect width={244*move(u*3-i)} height="101" rx="15" fill={c.accent}/>
    <text x="115" y="66" fontSize="46" textAnchor="middle" fontWeight="800" fill={u*3-i>.5?c.paper:c.ink}>{'0'+(i+1)}</text>
  </g>)}</g>
}
const visuals:Record<Graphic,React.ComponentType<Context>>={cache:Cache,lookup:Lookup,orbit:Orbit,sensor:Sensor,cycle:Cycle,
  circuit:Circuit,wave:Wave,plant:Plant,network:Network,filter:Filter,layers:Layers,flow:Flow,versus:Versus,steps:Steps};
export function Illustration({kind,...ctx}:Context&{kind:Graphic}){
  const Part=visuals[kind];
  return <Part {...ctx}/>;
}
