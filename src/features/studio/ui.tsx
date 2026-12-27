'use client';
import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {clock} from '@/shared/pixel';
import {pauseOtherMedia} from '../voices/LocalSpeechControls';
import {types,problem,studio,type Removal} from './api';

const paths={
 film:'M3 11h18v10H3z M3 11L1.7 6.1 19.4 1l1.4 5L3 11ZM7 4.7l4 4M13 3l4 4',
 refresh:'M21 3v6h-6M3 21v-6h6M4 10a8.5 8.5 0 0 1 15-4l2 3M20 14a8.5 8.5 0 0 1-15 4l-2-3',
 plus:'M12 5v14M5 12h14',folder:'M3 19V5h7l2 3h8v3M3 19l3-8h16l-3 8z',
 next:'M4 12h16m-7-7 7 7-7 7',right:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',back:'M20 12H4l7-7m-7 7 7 7',
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
 trash:'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3M10 10v7m4-7v7',
 check:'m4 12 5 5L20 6', close:'M5 5l14 14M5 19 19 5',use:'M5 19 19 5H7m12 0v12',
 lock:'M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6zM8 12l3 3 5-6',
 play:'M6 3v18l14-9z',pause:'M6 4h3v16H6zm9 0h3v16h-3z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
 upload:'M12 17V3m-6 6 6-6 6 6M3 15v6h18v-6',
 expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
 tune:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m8 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 edit:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',restore:'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2',
 spark:'m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3zM19 2v5m-2.5-2.5h5',
 file:'M4 3h11l5 5v13H4zM8 12h8M8 16h7M14 3v6h6',
 store:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-7h10v7',
};
type SymbolName=keyof typeof paths;
export function Icon({name,size=17}:{name:SymbolName;size?:number}){
  return <svg className="z-icon" width={size} height={size} viewBox="0 0 24 24" fill={name==='play'||name==='pause'?'currentColor':'none'}
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[name]}/></svg>
}
let dialogCount=0,priorOverflow='';
export function Modal({title,children,foot,close,size='',busy=false}:{title:string;children:ReactNode;foot?:ReactNode;close:()=>void;size?:string;busy?:boolean}){
  const ref=useRef<HTMLDialogElement>(null),label=useId();
  useEffect(()=>{
    const d=ref.current!;
    if(dialogCount++===0){priorOverflow=document.body.style.overflow;document.body.style.overflow='hidden'}
    d.showModal();
    return ()=>{d.close();if(--dialogCount===0)document.body.style.overflow=priorOverflow};
  },[]);
  return <dialog ref={ref} aria-labelledby={label} className={size} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <div className="modal-head"><h2 id={label}>{title}</h2><button type="button" className="icon" aria-label="关闭" disabled={busy} onClick={close}><Icon name="close" size={19}/></button></div>
    <div className="modal-body">{children}</div>
    {foot&&<div className="modal-foot">{foot}</div>}
  </dialog>
}
export function Select<T extends string>({label,value,change,entries,symbol,disabled}:{label:string;value:T;change:(v:T)=>void;entries:Record<string,string>;symbol?:SymbolName;disabled?:boolean}){
  return <span className="select">{symbol&&<Icon name={symbol} size={16}/>}<select aria-label={label} value={value} disabled={disabled} onChange={e=>change(e.target.value as T)}>
    {Object.entries(entries).map(([key,v])=><option key={key} value={key}>{v}</option>)}
  </select><Icon name="down" size={14}/></span>
}
export function Search({value,change,label}:{value:string;change:(v:string)=>void;label:string}){
  return <label className="search"><Icon name="search"/><input type="search" value={value} placeholder={label} aria-label={label} onChange={e=>change(e.target.value)}/></label>
}
export function DeleteButton({item,remove,disabled}:{item:Removal;remove:(r:Removal)=>void;disabled?:boolean}){
  const title='删除'+types[item.kind]+'「'+item.title+'」'+(item.version?'第 '+item.version+' 版':'');
  return <button className="icon danger-text" type="button" title={disabled?'处理完成后可删除':title} aria-label={title} disabled={disabled} onClick={()=>remove(item)}><Icon name="trash"/></button>
}
const effects={
 reference:'从参考库和创作台移除，已经保存的分镜和成片会保留当时选中的特征。',
 movie:'只移走这一版短片和它的下载入口。其他版本、已加入参考库的副本和分镜都会保留。',
 draft:'只移走这份分镜草稿。已经提交的制作任务、成片和参考视频都会保留。',
 export:'只移走这一次导出的成片。课程项目、讲稿、其他导出和参考视频都会保留。'
};
export function ConfirmRemoval({item,cancel,done}:{item:Removal;cancel:()=>void;done:(item:Removal)=>void}){
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function confirm(){
    setBusy(true);setError('');
    try{await studio('remove',{kind:item.kind,id:item.id});done(item)}
    catch(e){setError(problem(e));setBusy(false)}
  }
  return <Modal title={'删除这'+(item.kind==='draft'?'份':'条')+types[item.kind]+'？'} size="medium confirm" close={cancel} busy={busy} foot={<>
    <button className="outline" disabled={busy} onClick={cancel}>取消</button>
    <button className="primary danger" disabled={busy} onClick={confirm}><Icon name="trash"/>{busy?'正在移入…':'移入回收站'}</button></>}>
    <div className="delete-item">{item.poster&&<img alt="" src={item.poster}/>}<div><strong>{item.title}</strong>
      <small>{types[item.kind]}{item.version?' · 第 '+item.version+' 版':''}{item.seconds?' · '+clock(item.seconds):''}{item.createdAt?' · '+new Date(item.createdAt).toLocaleString('zh-CN',{hour12:false}):''}</small></div></div>
    <p>{effects[item.kind]}{!!item.others&&<> 同组还有 {item.others} 个版本可用。</>}</p><p>可随时在回收站恢复。本机文件会保留。</p>{error&&<p className="error" role="alert">{error}</p>}
  </Modal>
}
export function Video({src,poster,title,seconds,onTime,seek}:{src:string;poster?:string;title:string;seconds:number;onTime?:(t:number)=>void;seek?:{t:number}}){
  const video=useRef<HTMLVideoElement>(null);
  const [at,setAt]=useState(0),[playing,setPlay]=useState(false),[error,setError]=useState(false);
  const [duration,setDuration]=useState(seconds);
  const jump=(t:number)=>{if(video.current){video.current.currentTime=t;setAt(t);onTime?.(t)}};
  useEffect(()=>{if(seek)jump(seek.t)},[seek]);
  function toggle(){
    const v=video.current!;
    if(v.paused)void v.play().catch(e=>{if(e.name!=='AbortError')setError(true)});
    else v.pause();
  }
  return <div className="player compact">
    <div className="screen vertical">
      <video ref={video} aria-label={title} playsInline preload="metadata" poster={poster} src={src} onClick={toggle}
        onLoadedMetadata={e=>{const n=e.currentTarget.duration;if(isFinite(n))setDuration(n)}}
        onTimeUpdate={e=>{const t=e.currentTarget.currentTime;setAt(t);onTime?.(t)}} onPlay={e=>{pauseOtherMedia(e.currentTarget);setPlay(true)}} onPause={()=>setPlay(false)} onError={()=>setError(true)}/>
      <div className="transport">
        <button type="button" onClick={toggle} aria-label={(playing?'暂停':'播放')+title}><Icon name={playing?'pause':'play'} size={15}/></button>
        {clock(at)}<input type="range" aria-label="播放进度" value={Math.min(at,duration)} min="0" max={duration} step=".05" onChange={e=>jump(+e.target.value)}/>{clock(duration)}
        <button type="button" aria-label="全屏播放" onClick={()=>{const v=video.current!;v.controls=true;v.onfullscreenchange=()=>{v.controls=!!document.fullscreenElement};void v.requestFullscreen?.().catch(()=>{v.controls=true})}}><Icon name="expand" size={15}/></button>
      </div>
    </div>
    {error&&<p role="alert" className="error">预览无法播放，请检查本机视频文件。</p>}
  </div>
}
