import React,{useLayoutEffect,useRef,useState} from 'react';
import type {Beat} from '../../../shared/pixel';
import {paintFrame} from './world';

const cache=new Map<string,Promise<HTMLImageElement>>();
function backdrop(url:string){
  const found=cache.get(url);
  if(found)return found;
  const img=new Image();
  img.src=url;
  const result=img.decode().then(()=>img).catch(error=>{cache.delete(url);throw error});
  cache.set(url,result);
  return result;
}
type StageViewProps={shot:Beat;f:number;poster?:boolean;src:string;ready?:()=>void;fail?:(reason:Error)=>void};
export function StageView({shot,f,poster=false,src,ready,fail}:StageViewProps){
  const [picture,setPicture]=useState<{src:string;image:HTMLImageElement}>();
  const canvas=useRef<HTMLCanvasElement>(null);
  const sent=useRef(false);
  useLayoutEffect(()=>{
    let live=true;
    backdrop(src).then(image=>{if(live)setPicture({src,image})},err=>{if(live)fail?.(err)});
    return ()=>{live=false};
  },[src,fail]);
  useLayoutEffect(()=>{
    if(!picture||picture.src!==src)return;
    const context=canvas.current?.getContext('2d');
    if(!context){fail?.(new Error('无法初始化像素画布'));return}
    paintFrame(context,shot,f,picture.image,poster);
    if(ready&&!sent.current){sent.current=true;ready()}
  },[shot,picture,f,ready,fail,poster,src]);
  const text=shot.lines[0].replace(/[。.]$/u,'');
  const show=shot.first<=f&&f<shot.second+4;
  const role=shot.stage!.speaker;
  const accent=role==='bot'?'#8bfad8':'#ffda70';
  const font='"Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  return <div style={{position:'absolute',inset:0,containerType:'inline-size',background:'#272033',overflow:'hidden'}}>
    <canvas ref={canvas} width={480} height={270} style={{display:'block',width:'100%',height:'100%',imageRendering:'pixelated'}}/>
    {poster?<div style={{position:'absolute',inset:0,display:'flex',alignItems:'center',flexDirection:'column',
      color:'#ffefab',fontWeight:950,fontFamily:font,textAlign:'center'}}>
      <div style={{fontSize:'3.7cqw',marginTop:'2.1cqw',color:'#ffefd5',WebkitTextStroke:'.93cqw #251426',paintOrder:'stroke fill',
        textShadow:'0 .57cqw #862f29',letterSpacing:'.12cqw'}}>为什么 AI Agent 需要记忆？</div>
      <div style={{fontSize:'8.2cqw',lineHeight:1.2,marginTop:'1.4cqw',WebkitTextStroke:'1.3cqw #331628',
        paintOrder:'stroke fill',textShadow:'0 .96cqw #a83822, 0 1.55cqw #291626',letterSpacing:'.1cqw'}}>老样子</div>
      <div style={{marginTop:'auto',marginBottom:'1.9cqw',fontSize:'3.18cqw',color:'#fff5e0',letterSpacing:'.2cqw',
        WebkitTextStroke:'.75cqw #29152b',paintOrder:'stroke fill'}}>面馆篇 · 不加{shot.stage!.garnish}</div>
    </div>:show&&<div style={{position:'absolute',left:0,right:0,bottom:'7.1%',textAlign:'center',color:'#fff7dd',
      fontFamily:font,whiteSpace:'nowrap',fontWeight:900,fontSize:Math.min(3.23,83/text.length)+'cqw',lineHeight:1.12,
      textShadow:'0 .33cqw #20142b',WebkitTextStroke:'.49cqw #20142b',paintOrder:'stroke fill',letterSpacing:'.046cqw'}}>
      {text.split(/(香菜|辣椒|葱花|老样子|记忆)/).map((v,i)=><span key={i} style={{color:i%2?accent:'inherit'}}>{v}</span>)}
    </div>}
  </div>;
}
