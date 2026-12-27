'use client';
import {useEffect,useRef,useState,type DragEvent} from 'react';
import {clock,type Movie} from '@/shared/pixel';
import {fileFormats,refPath,sourceName,artNames,artNotes,storyNames,storyNotes,type RefVideo,type ReadyReference,type Art,type Structure} from '@/shared/reference';
import {DeleteButton,Icon,Modal,Select,Video} from './ui';
import {pending,poster,problem,mediaPath,ready,studio,upload,type Removal} from './api';
import {StudioArt} from '../pixel/StudioArt';

export const origins={upload:'本地上传',movie:'我的短片',export:'课程导出'};
const methods={timeline:'原始时间轴',speech:'按口播停顿估算',estimate:'按时长估算',cuts:'按画面切换估算'};
export const refRemoval=(r:RefVideo):Removal=>({kind:'reference',id:r.id,title:sourceName(r),poster:ready(r)?refPath(r.id,'poster'):undefined,seconds:r.profile?.seconds});

export function DropArea({choose,small=false}:{choose:(files:File[])=>void;small?:boolean}){
  const [hover,setHover]=useState(false),input=useRef<HTMLInputElement>(null);
  function drop(e:DragEvent){
    e.preventDefault();e.stopPropagation();setHover(false);
    if(e.dataTransfer.files[0])choose(Array.from(e.dataTransfer.files));
  }
  return <div className={'drop'+(hover?' is-over':'')+(small?' short':'')} onDragOver={e=>{e.preventDefault();setHover(true)}} onDragLeave={()=>setHover(false)} onDrop={drop}>
    <input type="file" multiple hidden aria-label="本地参考文件" ref={input} accept={fileFormats.map(x=>'.'+x).join(',')} onChange={e=>{
      const files=Array.from(e.target.files||[]);e.target.value='';if(files.length)choose(files);
    }}/>
    <button type="button" className="drop-inner" onClick={()=>input.current?.click()}>
      <span className="drop-symbol"><Icon name="upload" size={22}/></span>
      <span><b>拖入视频，或点击选择文件（可多选）</b><small>MP4、MOV、M4V、WebM、MKV · 512 MB 以内 · 最长 20 分钟</small></span>
    </button>
  </div>
}

export function AddReference({files,close,done,works,onlySave}:{files?:File[];close:()=>void;done:(rows:RefVideo[],apply:boolean)=>void;works:()=>void;onlySave:boolean}){
  const [apply,setApply]=useState(!onlySave);
  const [progress,setProgress]=useState<number>(),[issue,setIssue]=useState(''),[name,setName]=useState('');
  const current=useRef<AbortController>(null);
  async function choose(values:File[]){
    if(current.current)return;
    const controller=new AbortController();
    current.current=controller;
    const saved=new Map<string,RefVideo>(),errors:string[]=[];
    setIssue('');
    try{
      for(const [i,value] of values.entries()){
        if(controller.signal.aborted)return;
        setProgress(0);setName((i+1)+' / '+values.length+' · '+value.name);
        try{const r=await upload(value,setProgress,controller.signal);saved.set(r.id,r)}
        catch(e){errors.push(value.name+' · '+problem(e))}
      }
      if(controller.signal.aborted)return;
      if(errors.length){
        setProgress(undefined);setIssue('已存入 '+saved.size+' 条。'+errors.join('。'));return;
      }
      done([...saved.values()],apply&&values.length===1);
    }finally{if(current.current===controller)current.current=null}
  }
  useEffect(()=>{
    // Start only once after mounting, including in React development strict mode.
    const task=files?setTimeout(()=>choose(files),0):undefined;
    return ()=>{clearTimeout(task);current.current?.abort()};
  },[files]);
  return <Modal close={close} title="添加参考视频" size="medium" foot={
    progress===undefined?<><button className="link left" onClick={works}><Icon name="film"/>从我的作品选择</button>
      <button className="outline" onClick={close}>关闭</button></>:<button className="outline" onClick={close}>{progress===100?'关闭':'取消传输'}</button>}>
    {progress!==undefined?<div className="loadbox" role="status"><b>{progress===100?'正在保存到本机…':'正在导入 '+progress+'%'}</b>
      <progress max={100} value={progress}/><small>{name}</small></div>:<DropArea choose={choose}/>}
    {issue&&<p role="alert" className="error">{issue}</p>}
    {progress===undefined&&<label className="allow"><input type="checkbox" checked={apply} onChange={e=>setApply(e.target.checked)}/>单个文件导入后用于本次创作，多选时只存入参考库</label>}
    <p className="helper">文件保存在这台电脑。本机会读取画面、镜头节奏和部分口播。导入后可以继续创作，分析结果会留在参考库。</p>
    <small className="hint">请使用你有权使用的素材。原视频、音色和识别原文不会发给导演模型。</small>
  </Modal>
}

export function RefPanel({reference,fallback,add,pick,detach,inspect,useMovie,retry,working}:{
  reference?:RefVideo;fallback?:Movie;add:()=>void;pick:()=>void;detach:()=>void;inspect:(r:ReadyReference)=>void;
  useMovie:(id:string)=>void;retry:(id:string)=>void;working:boolean;
}){
  return <section className="ref-box" aria-label="参考视频">
    <div className="section-line"><h2>参考视频</h2><div className="tools">
      <button type="button" className="link" onClick={pick}><Icon name="folder"/>{reference?'更换参考':'从库中选'}</button>
      <button className="add" type="button" onClick={add}><Icon name="plus"/>添加参考视频</button>
    </div></div>
    {ready(reference)?<Video key={reference.id} title={reference.title} src={refPath(reference.id,'preview')} poster={refPath(reference.id,'poster')} seconds={reference.profile.seconds}/>:
     reference?<div className="loadbox" role="status"><Icon name="film" size={31}/><b>{reference.status==='failed'?'这条视频还未分析成功':reference.status==='queued'?'分析已排队':'正在分析参考片'}</b>
      {pending(reference.status)&&<progress value={reference.progress} max={1}/>}<span>{reference.message}</span>
      {reference.status==='failed'&&<button className="outline" disabled={working} onClick={()=>retry(reference.id)}>重新分析</button>}</div>:
     fallback?<Video key={fallback.id} title={fallback.title} seconds={fallback.brief.seconds} src={mediaPath(fallback.id)} poster={poster(fallback.id)}/>:
     <div className="empty-ref"><button type="button" onClick={add} aria-label="拖入或选择参考视频"><StudioArt/></button><button type="button" onClick={add} className="link"><Icon name="upload"/>拖入视频或点击添加</button></div>}
    {reference?<div className="ref-name"><strong title={sourceName(reference)}>{sourceName(reference)}</strong>
      {ready(reference)&&<button className="link" onClick={()=>inspect(reference)}>查看拆解 <Icon name="right"/></button>}
      <button className="icon detach" aria-label="取消本次参考" title="取消本次参考，保留在参考库" onClick={detach}><Icon name="close"/></button>
    </div>:fallback&&<div className="ref-name"><strong title={fallback.title}>最近成片 · {fallback.title}</strong>
      <button disabled={working} className="link" onClick={()=>useMovie(fallback.id)}><Icon name="use"/>用作参考</button></div>}
  </section>
}

function Timeline({r}:{r:ReadyReference}){
  const {analysis:a,profile:p}=r;
  const [at,setAt]=useState(0),[seek,setSeek]=useState<{t:number}>();
  const cols=r.origin==='movie'?3:6,rows=Math.ceil(a.keyframes.length/cols);
  const pos=(n:number,m:number)=>(m===1?0:n*100/(m-1))+'%';
  const active=a.keyframes.findLastIndex(t=>t<=at+.02);
  return <div>
    <Video src={refPath(r.id,'preview')} poster={refPath(r.id,'poster')} title={r.title} seconds={p.seconds} seek={seek} onTime={setAt}/>
    <div className="strip">{a.keyframes.map((t,i)=><button key={i} className={active===i?'current':''} onClick={()=>setSeek({t})}
      style={{backgroundImage:'url('+refPath(r.id,'strip')+')',backgroundSize:cols*100+'% '+rows*100+'%',backgroundPosition:pos(i%cols,cols)+' '+pos(Math.floor(i/cols),rows)}}
      aria-label={'跳转到 '+t.toFixed(1)+' 秒'}><span>{clock(t)}</span></button>)}</div>
    <div className="cut-markers" aria-label="原片分析分段">
      {a.detected.starts.map((t,i)=><button key={i} aria-label={'第 '+(i+1)+' 段 · '+t+' 秒'} title={t+' 秒'} onClick={()=>setSeek({t})}
        className={at>=t&&at<(a.detected.starts[i+1]??p.seconds)?'on':''}
        style={{flexGrow:((a.detected.starts[i+1]??p.seconds)-t)}}/>)}
    </div>
    <p className="hint">{origins[r.origin]}{r.sourceVersion?' · 第 '+r.sourceVersion+' 版':''} · {a.width} × {a.height} · {methods[a.method]} · 原始 {a.detected.starts.length} 段</p>
    <details className="transcript"><summary>查看分析依据{a.transcript?'和口播片段':''}</summary>
      <p>{a.storyNote}</p><p>{a.visualNote}</p><p>{a.voiceNote}</p>{a.transcript&&<blockquote>{a.transcript}</blockquote>}
    </details>
  </div>
}
export function InspectReference({r,close,save,remove,retry}:{retry:()=>void;r:ReadyReference;close:()=>void;save:(item:ReadyReference,use:boolean)=>void;remove:(item:Removal)=>void}){
  const [title,setTitle]=useState(r.title),[style,setStyle]=useState<Art>(r.profile.style);
  const [structure,setStructure]=useState<Structure>(r.profile.structure);
  const [count,setCount]=useState(String(r.profile.starts.length)),[accent,setAccent]=useState(r.profile.accent);
  const [busy,setBusy]=useState(false),[issue,setIssue]=useState('');
  const dirty=title!==r.title||style!==r.profile.style||structure!==r.profile.structure||Number(count)!==r.profile.starts.length||accent!==r.profile.accent;
  const limit=Math.max(r.analysis.detected.starts.length,Math.min(400,Math.max(1,Math.floor(r.profile.seconds*2))));
  function reset(){
    const p=r.analysis.detected;
    setStyle(p.style);setStructure(p.structure);setCount(String(p.starts.length));setAccent(p.accent);setIssue('');
  }
  async function commit(use:boolean){
    if(!dirty){save(r,use);return}
    setBusy(true);setIssue('');
    try{
      const d=r.analysis.detected;
      const reset=style===d.style&&structure===d.structure&&Number(count)===d.starts.length&&accent===d.accent;
      const changes={title,style,structure,count:Number(count),accent,revision:r.revision,reset};
      const next=await studio<ReadyReference>('editReference',{id:r.id,changes});
      save(next,use);
    }catch(e){setIssue(problem(e));setBusy(false)}
  }
  return <Modal title="参考片拆解" size="large" close={close} busy={busy} foot={<>
    <span className="left"><DeleteButton item={refRemoval(r)} remove={remove} disabled={busy}/></span>
    <button className="link" onClick={reset} disabled={busy}>恢复分析值</button>
    <button className="outline" onClick={()=>commit(false)} disabled={busy}>{dirty?'保存修改':'关闭'}</button>
    <button className="primary" disabled={busy} onClick={()=>commit(true)}><Icon name="use"/>{dirty?'保存并使用':'用作参考'}</button></>}>
    <div className="inspect-title"><label className="name-field"><input aria-label="参考片名称" value={title} maxLength={100} onChange={e=>setTitle(e.target.value)}/></label>
      <span className="hint">{r.customized?'已校正':r.analysis.method==='timeline'?'时间轴已读取':'本机分析 · 可校正'}</span></div>
    <div className="details"><Timeline r={r}/><div className="breakdown">
      <div><b>讲法</b><Select label="参考讲法" entries={storyNames} value={structure} change={setStructure}/></div>
      <p>{storyNotes[structure]}</p>
      <div><b>镜头节奏</b><label><input aria-label="参考分段数" type="number" min="1" max={limit} value={count} onChange={e=>setCount(e.target.value)}/> 段</label></div>
      <p>{Number(count)>0&&Number(count)<=limit?'平均 '+(r.profile.seconds/Number(count)).toFixed(1)+' 秒 / 段。':'可填 1 至 '+limit+'。'}
        {Number(count)===r.analysis.detected.starts.length?'保留原片的长短变化，成片会适配口播。':'调整段数后按均匀节奏换算。'}</p>
      <div><b>画面风格</b><Select label="参考画风" entries={artNames} value={style} change={setStyle}/></div>
      <p>{artNotes[style]}</p>
      {style!=='pixel'&&style!=='ink'&&<div><b>强调色</b><input type="color" aria-label="参考强调色" value={accent||'#5caac5'} onChange={e=>setAccent(e.target.value)}/></div>}
    </div></div>
    {r.origin!=='movie'&&<div className="inspect-title"><span className="hint">{dirty?'请先保存修改再重新分析。':'重新分析会保留手动校正，已有分镜和成片不变。'}</span>
      <button className="outline" disabled={busy||dirty} onClick={retry}>重新分析</button></div>}
    {issue&&<p className="error" role="alert">{issue}</p>}
  </Modal>
}
