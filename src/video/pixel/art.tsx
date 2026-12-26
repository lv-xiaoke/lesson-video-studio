import React, {type ReactNode} from 'react';
import {interpolate} from 'remotion';
import {Dog, Room, Desk, px} from './sprites';

export {Dog, Room, Desk, px};
export const C = {
  ink: '#101328', abyss:'#0b1423', navy:'#202744', edge:'#454660', lapis:'#353957',
  metal:'#74647a', hi:'#c38f81', brass:'#cd7954', copper:'#97504b', cream:'#fff0c5',
  light:'#fff8e0', paper:'#ffdd9f', yellow:'#ffcb64', gold:'#f39a4e', red:'#ff746d',
  darkRed:'#843d4d', pink:'#ffa889', mint:'#73f5c1', jade:'#299988', ice:'#8cdcf7',
  teal:'#346364', lake:'#183549', plum:'#433353', grey:'#a3aac1', blue:'#66769d'
};
export const font = '"Microsoft YaHei", "Noto Sans SC", "Microsoft YaHei UI", sans-serif';
export const round = Math.round;
export const seq = (count:number) => Array.from({length:count}, (_,i)=>i);
export const part = (f:number,a:number,b:number) => interpolate(f,[a,b],[0,1], {extrapolateLeft:'clamp',extrapolateRight:'clamp'});
export const ease = (f:number,a:number,b:number) => {const p=part(f,a,b);return p*p*(3-2*p)};
export const slide = (f:number,a:number,b:number,x:number,y:number) => round(x+(y-x)*ease(f,a,b));
export const bounce = (f:number,t:number,how=4,len=14) => -round(how*Math.sin(part(f,t,t+len)*Math.PI));
export const knock = (f:number,t:number,k=1) => round(k*([3,-2,-2,1,1,-1,0,1,0][f-t]||0));
export const st = (x:number,y:number,s=1) => 'translate('+round(x)+' '+round(y)+') scale('+s+')';
export const cam = (x:number,y:number,s:number,dx=0,dy=0) => 'translate('+round(x*(1-s)+dx)+' '+round(y*(1-s)+dy)+') scale('+s+')';
export const spin = (r:number,x=0,y=0)=>'rotate('+round(r)+' '+x+' '+y+')';
export type XY = {x:number;y:number};

const font5:Record<string,string> = {
  '0':'0e11131519110e','1':'040c040404040e','2':'0e11010204081f','3':'1e01010e01011e',
  '4':'02060a121f0202','5':'1f10101e01011e','6':'0e10101e11110e','7':'1f010204080808',
  '8':'0e11110e11110e','9':'0e11110f01010e','+':'0004041f040400','-':'0000001f000000',
  '=':'00001f001f0000','?':'0e110102040004','!':'04040404040004','x':'0000110a040a11',
  '.':'00000000000004','/':'01010204081010','>':'00100804081000','<':'00010204020100',
  ':':'00040000000400','_':'0000000000001f',' ':'00000000000000','(':'02040808080402',
  ')':'08040202020408',',':'00000000040408','#':'0a0a1f0a1f0a0a','≠':'00021f041f0800',
  'A':'0e11111f111111','B':'1e11111e11111e','C':'0f10101010100f','D':'1e11111111111e',
  'E':'1f10101e10101f','F':'1f10101e101010','G':'0f10101711110e','H':'1111111f111111',
  'I':'0e04040404040e','J':'0702020202120c','K':'11121418141211','L':'1010101010101f',
  'M':'111b1515111111','N':'11191513111111','O':'0e11111111110e','P':'1e11111e101010',
  'Q':'0e11111115120d','R':'1e11111e141211','S':'0f10100e01011e','T':'1f040404040404',
  'U':'1111111111110e','V':'11111111110a04','W':'1111111515150a','X':'11110a040a1111',
  'Y':'11110a04040404','Z':'1f01020408101f','a':'00000e010f110f','b':'10101e1111111e',
  'c':'00000f1010100f','d':'01010f1111110f','e':'00000e111f100e','f':'0609091c080808',
  'g':'00000f11110f01','h':'10101e11111111','i':'04000c0404040e','j':'0200060202120c',
  'k':'10101214181412','l':'0c04040404040e','m':'00001a15151515','n':'00001e11111111',
  'o':'00000e1111110e','p':'00001e11111e10','q':'00000f11110f01','r':'00001619101010',
  's':'00000f100e011e','t':'08081e08080906','u':'0000111111110f','v':'00001111110a04',
  'w':'0000111115150a','y':'00001111110f01','z':'00001f0204081f'
};
const glyphs:Record<string,string> = {};
function glyph(word:string) {
  if(glyphs[word])return glyphs[word];
  let path='';
  [...word].forEach((ch,i)=>{
    const byte=font5[ch]||font5['?'];
    for(let r=0;r<7;r++){
      const n=parseInt(byte.slice(r*2,r*2+2),16);
      let x=0;
      while(x<5){
        if(!(n&(16>>x))){x++;continue}
        const a=x;
        while(x<5&&(n&(16>>x)))x++;
        path+='M'+(i*6+a)+' '+r+'h'+(x-a)+'v1h-'+(x-a)+'z';
      }
    }
  });
  glyphs[word]=path;
  return path;
}
export function Bits({x,y,s=1,c=C.cream,v,align='center',shade,op=1}:XY&{s?:number;c?:string;v:string;align?:'center'|'left'|'right';shade?:string;op?:number}){
  const w=(v.length*6-1)*s;
  const offset=align==='center'?w/2:align==='right'?w:0;
  return <g opacity={op} transform={st(x-offset,y-3.5*s,s)}>
    {shade&&<path transform="translate(0 .48)" fill={shade} d={glyph(v)}/>}
    <path d={glyph(v)} fill={c}/>
  </g>
}
export function Txt({x,y,sz=8,c=C.cream,children,align='middle',weight=800,shade,space=0}: XY & {sz?:number;c?:string;children:ReactNode;align?:'start'|'middle'|'end';weight?:number;shade?:string;space?:number}){
  const props={x,y:y+sz*.344,textAnchor:align,fontFamily:font,fontSize:sz,fontWeight:weight,letterSpacing:space};
  return <g style={{textRendering:'geometricPrecision'}}>{shade&&<text {...props} transform="translate(0 1.05)" fill={shade}>{children}</text>}<text {...props} fill={c}>{children}</text></g>;
}
export function tile(x:number,y:number,w:number,h:number,c:string,r=2,o=1){
  return <path fill={c} opacity={o} d={'M'+(x+r)+' '+y+'h'+(w-2*r)+'v'+r+'h'+r+'v'+(h-2*r)+'h-'+r+'v'+r+'h-'+(w-2*r)+'v-'+r+'h-'+r+'v-'+(h-2*r)+'h'+r+'z'}/>;
}
export function Bolt({x,y,c=C.metal}:XY&{c?:string}){
  return <g>{px(x-2,y-2,4,5,C.ink)}{px(x-2,y-2,4,4,c)}{px(x-2,y-2,3,1,'#ffeaaa',.48)}{px(x-1,y,2,1,C.ink)}</g>
}
export function Housing({x,y,w,h,c=C.lapis,lip=C.metal,shadow=C.navy,rivets=false,children}:XY&{w:number;h:number;c?:string;lip?:string;shadow?:string;rivets?:boolean;children?:ReactNode}){
  return <g transform={st(x,y)}>
    {tile(0,3,w,h,C.ink,5)}{tile(0,0,w,h,C.ink,5)}{tile(2,2,w-4,h-4,shadow,4)}
    {tile(2,2,w-4,h-8,lip,4)}{tile(3,4,w-7,h-10,c,3)}{px(8,3,w*.36,1,C.cream,.34)}
    {rivets&&[[7,8],[w-8,8],[7,h-12],[w-8,h-12]].map(([x0,y0],i)=><Bolt key={i} x={x0} y={y0}/>)}
    {children}
  </g>
}
export function Spark({x,y,f,c=C.yellow,s=1}:XY&{f:number;c?:string;s?:number}){
  const p=Math.abs((f%44)-22);
  return <g transform={st(x,y,s)}>{px(-1,-1,2,2,c)}
    {p<15&&<>{px(-3,-1,6,2,c)}{px(-1,-3,2,6,c)}</>}
    {p<7&&<>{px(-5,0,10,1,c)}{px(0,-5,1,10,c)}{px(-1,-1,2,2,C.light)}</>}
  </g>
}
export function Burst({x,y,f,c=C.yellow,len=22,r=22,count=10}:XY&{f:number;c?:string;len?:number;r?:number;count?:number}){
  const p=part(f,0,len);
  if(p===0||p===1)return null;
  return <g opacity={Math.min(1,(1-p)*2)}>{seq(count).map(i=>{
    const a=(i/count)*Math.PI*2, d=(1-(1-p)**3)*r*(.8+(i%3)*.18);
    return <g key={i} transform={st(x+Math.cos(a)*d,y+Math.sin(a)*d+13*p*p)}>
      {px(-1,-1,i%2?3:1,i%2?1:3,i%3===1?C.light:c)}
    </g>})}</g>
}
export function Lamp({x,y,c=C.mint,on=true,r=4}:XY&{c?:string;on?:boolean;r?:number}){
  return <g transform={st(x,y)}>
    {on&&tile(-r-5,-r-5,r*2+10,r*2+10,c,4,.10)}
    {tile(-r-2,-r-2,r*2+4,r*2+5,C.ink,2)}{tile(-r,-r,r*2,r*2,on?c:'#44445e',1)}
    {px(-r+1,-r+1,r,1,on?C.light:C.blue)}{px(-r+1,r-2,r*2-2,2,C.ink,.28)}
  </g>
}
export function Check({x,y,s=1,c=C.mint,fail=false}:XY&{s?:number;c?:string;fail?:boolean}){
  return <g transform={st(x,y,s)}><path d={fail?'M-6 -4l2 -2 4 4 4 -4 2 2 -4 4 4 4 -2 2 -4 -4 -4 4 -2 -2 4 -4z':'M-8 0l3 -3 4 4 7 -8 3 3 -10 11z'} fill={c}/></g>
}
export function Thought({x,y,f,v='?',c=C.yellow,scale=1}:XY&{f:number;v?:string;c?:string;scale?:number}){
  return <g transform={st(x,y+bounce(f,0,4)+round(1.3*Math.sin(f*.145)),scale)}>
    {tile(-13,-13,27,25,C.ink,4)}{tile(-11,-11,23,21,C.cream,3)}
    <path d="M-5 9v9h3l8-9" fill={C.ink}/><path d="M-3 8v6l6-6" fill={C.cream}/>
    <Bits v={v} s={v.length===1?2:1.35} x={0} y={0} c={c===C.yellow?'#944543':c}/>
  </g>
}
export function Pup({x,y,g,s=1.5,walk=false,side=false,writing=false,flip=false,think=false,mood='',jump=0}:XY & {g:number;s?:number;walk?:boolean;side?:boolean;writing?:boolean;flip?:boolean;think?:boolean;mood?:string;jump?:number}){
  const bob=walk?(Math.floor(g/4)%2?-2:0):(Math.floor(g/13)%2?0:-1);
  return <g transform={st(x,y+jump)+' scale('+(flip?-1:1)+' 1)'}>
    <Dog x={0} y={0} frame={g} scale={s} side={side} thinking={think} walking={walk} writing={writing}/>
    <g transform={st(0,bob,s)}>
      {!side&&mood==='surprise'&&<>
        {[-8,8].map((k)=><g key={k}>{px(k-3,-31,6,7,C.ink)}{px(k-2,-30,4,5,C.cream)}{px(k,-30,2,4,C.ink)}</g>)}
        {px(-2,-22,4,4,'#75394a')}{px(-1,-20,2,2,C.pink)}
      </>}
      {!side&&mood==='happy'&&<>{[-8,8].map((k)=><g key={k}>{px(k-2,-30,4,6,'#de8754')}{px(k-3,-28,6,2,C.ink)}{px(k-2,-29,4,1,C.ink)}{px(k-2,-26,4,2,'#de8754')}{px(k-2,-25,4,1,C.pink)}</g>)}</>}
      {mood==='focus'&&side&&<>{px(5,-31,4,1,C.ink)}{px(8,-30,2,1,C.ink)}</>}
    </g>
  </g>
}
