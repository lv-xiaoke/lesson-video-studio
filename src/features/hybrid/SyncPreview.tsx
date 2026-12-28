'use client';

import {useCallback,useEffect,useEffectEvent,useMemo,useRef,useState,type RefObject} from 'react';
import {Player,type CallbackListener,type PlayerRef} from '@remotion/player';
import {AbsoluteFill,Html5Video} from 'remotion';
import {FPS,type Film} from '@/shared/pixel';
import {directEdits,type ClipSource,type HybridVersion,type ShotEdit} from '@/shared/hybrid';
import {HybridVisual} from '@/video/hybrid/HybridVisual';
import ui from './preview.module.css';

type Props={
  film:Film;
  edits:ShotEdit[];
  clips:Record<string,ClipSource>;
  versions:HybridVersion[];
  original:string;
  showCurrent?:number;
  playerRef:RefObject<PlayerRef|null>;
  onFrame:(frame:number)=>void;
};
type View={id:string;name:string;edits:ShotEdit[]|null};
type CompareProps=Pick<Props,'film'|'original'|'clips'>&{
  views:View[];
  stacked:boolean;
  labelHeight:number;
  problem:(message:string)=>void;
};
const W=1920,H=1080;
const modes=['单屏','双屏','三屏'];

// The original stays mounted as the only audio track, even when A isn't visible.
// Each viewport keeps the same 1080p coordinate system used by the export.
function Comparison({film,original,clips,views,stacked,labelHeight,problem}:CompareProps){
  const at=views.findIndex(v=>v.id==='A');
  function position(i:number){
    return {left:stacked?0:i*W,top:(stacked?i*(H+labelHeight):0)+labelHeight};
  }
  return <AbsoluteFill style={{background:'#101923'}}>
    <Html5Video src={original} pauseWhenBuffering acceptableTimeShiftInSeconds={.08}
      onError={()=>problem('原片无法播放，请检查本机成片文件。')}
      style={{position:'absolute',width:W,height:H,...position(Math.max(0,at)),opacity:at<0?0:1}}/>
    {views.map((view,i)=><div key={view.id} style={{position:'absolute',width:W,height:H,...position(i)}}>
      {labelHeight>0&&<div style={{position:'absolute',top:-labelHeight,width:W,height:labelHeight,
        fontSize:labelHeight*.48,lineHeight:labelHeight+'px',color:'#d0f7e9',paddingInline:labelHeight*.6,
        overflow:'hidden',whiteSpace:'nowrap',textOverflow:'ellipsis'}}>{view.name}</div>}
      {view.edits&&<div style={{position:'absolute',inset:0,overflow:'hidden'}}>
        <HybridVisual film={film} edits={view.edits} clips={clips} onClipError={problem}/>
      </div>}
    </div>)}
  </AbsoluteFill>;
}

export function SyncPreview({film,edits,clips,versions,original,playerRef,onFrame,showCurrent}:Props){
  const [single,setSingle]=useState('C');
  const [panels,setPanels]=useState<string[]>([]);
  const [width,setWidth]=useState(800);
  const [fullscreen,setFullscreen]=useState(false);
  const [error,setError]=useState('');
  const [retry,setRetry]=useState({key:0,frame:0});
  const problem=useCallback((message:string)=>{
    playerRef.current?.pause();
    setError(message);
  },[playerRef]);
  const notify=useEffectEvent(onFrame);
  useEffect(()=>{
    const player=playerRef.current;
    if(!player)return;
    const update:CallbackListener<'frameupdate'>=e=>notify(e.detail.frame);
    const expand:CallbackListener<'fullscreenchange'>=e=>setFullscreen(e.detail.isFullscreen);
    const fail=()=>problem('预览未能载入。请检查镜头素材或切换版本。');
    const observer=new ResizeObserver(([entry])=>{
      if(entry.contentRect.width>0)setWidth(Math.round(entry.contentRect.width));
    });
    const container=player.getContainerNode();
    if(container)observer.observe(container);
    player.addEventListener('frameupdate',update);
    player.addEventListener('fullscreenchange',expand);
    player.addEventListener('error',fail);
    return ()=>{
      observer.disconnect();
      player.removeEventListener('frameupdate',update);
      player.removeEventListener('fullscreenchange',expand);
      player.removeEventListener('error',fail);
    };
  },[playerRef,retry.key,problem]);

  const choices=useMemo<View[]>(()=>[
    {id:'A',name:'A 原片',edits:null},
    {id:'B',name:'B 素材',edits:directEdits(edits)},
    {id:'C',name:'C 当前',edits},
    ...versions.map(v=>({id:v.id,name:v.name,edits:v.edits})),
  ],[edits,versions]);
  const selected=choices.find(v=>v.id===single)??choices[2];
  const views=useMemo(()=>{
    if(!panels.length)return [selected];
    // A version may disappear after another tab saves a newer history.
    const spare=choices.filter(v=>!panels.includes(v.id));
    return panels.map(id=>choices.find(v=>v.id===id)??spare.shift()!);
  },[choices,panels,selected]);
  const hasSource=views.some(v=>v.id==='B');
  const hasCurrent=views.some(v=>v.id==='C');
  const count=views.length;
  const stacked=count>1&&width<540;
  const cw=stacked?W:W*count;
  // Reserve a strip for the native transport, otherwise it covers subtitles when paused.
  const labelHeight=count>1&&(stacked||fullscreen)?Math.round(28*cw/width):0;
  const ch=(stacked?count:1)*(H+labelHeight)+Math.ceil(64*cw/width);
  const inputProps=useMemo(()=>({film,original,clips,views,stacked,labelHeight,problem}),
    [film,original,clips,views,stacked,labelHeight,problem]);

  function resetError(){
    if(!error)return;
    setRetry({key:retry.key+1,frame:playerRef.current?.getCurrentFrame()??0});
    setError('');
  }
  // Only an explicit edit request changes the user's chosen comparison.
  const previousRequest=useRef(showCurrent);
  const revealCurrent=useEffectEvent(()=>{
    resetError();
    if(hasCurrent)return;
    if(count===1)setSingle('C');
    else setPanels([...views.slice(0,-1).map(v=>v.id),'C']);
  });
  useEffect(()=>{
    if(previousRequest.current===showCurrent)return;
    previousRequest.current=showCurrent;
    revealCurrent();
  },[showCurrent]);
  function focus(id:string){
    resetError();
    setSingle(id);
    setPanels([]);
  }
  function compare(n:number){
    const ids=views.map(v=>v.id);
    if(n===1)return focus(ids.includes(selected.id)?selected.id:ids.at(-1)!);
    resetError();
    if(n===2){
      if(count===1)return setPanels([selected.id==='C'?'A':selected.id,'C']);
      const omit=ids.includes('B')?'B':ids.includes('A')?'A':ids[2];
      return setPanels(ids.filter(id=>id!==omit));
    }
    const saved=ids.filter(id=>versions.some(v=>v.id===id));
    setPanels(saved.length===2?[...saved,'C']:['A',saved[0]??'B','C']);
  }
  function pick(index:number,id:string){
    resetError();
    // Selecting a version already on the screen swaps the two positions.
    setPanels(views.map((v,i)=>i===index?id:v.id===id?views[index].id:v.id));
  }
  return <section aria-label="多版本同步预览" className={ui.preview}>
    <div className={ui.tools}>
      <div className={ui.versions} role="group" aria-label="单独预览版本">
        {choices.slice(0,3).map(v=><button type="button" key={v.id} aria-pressed={count===1&&v.id===selected.id}
          onClick={()=>focus(v.id)}>{v.name}</button>)}
        {!!versions.length&&<select aria-label="预览已存版本"
          value={count===1&&versions.some(v=>v.id===selected.id)?selected.id:''}
          onChange={e=>focus(e.target.value)}>
          <option value="" disabled>已存版本</option>
          {versions.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
        </select>}
      </div>
      <div className={ui.modes} role="group" aria-label="同步对比">
        {modes.map((name,i)=><button key={name} type="button" aria-pressed={count===i+1}
          onClick={()=>{if(count!==i+1)compare(i+1)}}>
          <svg width="16" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
            <rect x="1" y="1" width="16" height="12" rx="2"/>
            {i===1&&<path d="M9 1v12"/>}{i===2&&<path d="M6 1v12M12 1v12"/>}
          </svg>{name}
        </button>)}
      </div>
    </div>
    <div className={ui.stage}>
      {count>1&&<div className={ui.selectors}>
        {views.map((view,i)=><select key={i} aria-label={'第 '+(i+1)+' 屏版本'} value={view.id}
          onChange={e=>pick(i,e.target.value)}>
          {choices.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
        </select>)}
      </div>}
      <Player key={retry.key} ref={playerRef} component={Comparison} inputProps={inputProps}
        compositionWidth={cw} compositionHeight={ch} durationInFrames={film.frames} fps={FPS}
        style={{width:'100%',aspectRatio:cw+' / '+ch}} initialFrame={retry.frame}
        controls alwaysShowControls moveToBeginningWhenEnded={false} doubleClickToFullscreen
        showPlaybackRateControl={[.5,1,1.5]} acknowledgeRemotionLicense
        errorFallback={()=>null}/>
    </div>
    {error?<div role="alert" className={ui.error}>{error}<button type="button" onClick={resetError}>重新加载</button></div>
      :(hasSource||!hasCurrent)&&<p className={ui.note}>
        {hasSource&&'B 显示所选素材和原字幕，未选素材的镜头沿用原动画。'}
        {!hasCurrent&&'切到「C 当前」查看图层改动。'}
      </p>}
  </section>;
}
