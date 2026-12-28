import React, {useCallback, useMemo, useState} from 'react';
import {
  AbsoluteFill, Loop, OffthreadVideo, Sequence, staticFile, useCurrentFrame,
  useDelayRender, useRemotionEnvironment, useVideoConfig,
} from 'remotion';
import {textWidth, type Beat, type Film} from '../../shared/pixel';
import type {ClipSource, ShotEdit} from '../../shared/hybrid';
import {StoryFrame} from '../pixel/scenes';
import {StageView} from '../pixel/noodle/StageView';
import {font} from '../pixel/art';

export type HybridProps = {
  film: Film;
  edits: ShotEdit[];
  clips: Record<string, ClipSource>;
  onClipError?: (message:string)=>void;
};

function Stage({shot, f}: {shot:Beat; f:number}) {
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(()=>delayRender('等待布景'));
  const ready = useCallback(()=>continueRender(handle), [continueRender, handle]);
  return <StageView shot={shot} f={f} ready={ready} fail={cancelRender}
    src={staticFile('pixel/noodle/'+shot.stage!.set+'.png')}/>;
}

// Keep the original timing and reading order. A shot-local change must never
// mutate the source film shared by other panels in the comparison player.
function editedFrame(film:Film, index:number, edit:ShotEdit, separateCaptions:boolean):Film {
  const original = film.shots[index];
  const shot = {...original, ...edit.labels};
  const captions = separateCaptions || !edit.captions.visible ? [] : film.captions;
  if (shot.stage && !captions.length) shot.lines = [''];
  return {
    ...film, captions,
    title:index===0 && edit.labels ? edit.labels.title : film.title,
    shots:film.shots.map((s,i)=>i===index ? shot : s),
    demonstrations:film.demonstrations?.map((d,i)=>
      i===index && d && 'claim' in d && edit.example ? {...d, ...edit.example} : d),
  };
}

function AnimatedScene({film,index,edit,split,separateCaptions}: {
  film:Film; index:number; edit:ShotEdit; split:boolean; separateCaptions:boolean;
}) {
  const f=useCurrentFrame();
  const version=useMemo(()=>editedFrame(film,index,edit,separateCaptions),[film,index,edit,separateCaptions]);
  const shot=version.shots[index];
  const scene=shot.stage ? <Stage shot={shot} f={f}/> :
    <StoryFrame frame={{shot,f,g:f+shot.from}} index={index} film={version} clean={split}/>;
  if(!split) return scene;

  // In a split take the left actor is supplied by footage. Keep the original
  // chalkboard / page reveal large enough to read instead of duplicating the dog.
  const demo=(!version.visual || version.visual==='pixel') && version.demonstrations?.[index];
  const page=demo && (demo.kind==='pages'||demo.kind==='reverse');
  const fill=demo && demo.kind==='fill';
  const scale=page ? 1.65 : fill ? 1.42 : 1;
  const left=page ? '-65%' : fill ? '-38.5%' : 0;
  const top=page ? '-15%' : fill ? '-3%' : 0;
  return <div style={{position:'absolute',left:'40%',right:0,top:0,height:'84%',overflow:'hidden',
    display:'flex',alignItems:'center'}}>
    <div style={{width:'100%',aspectRatio:'16 / 9',position:'relative'}}>
      <div style={{position:'absolute',left,top,width:(scale*100)+'%',height:(scale*100)+'%'}}>{scene}</div>
    </div>
  </div>;
}

function Footage({clip,edit,onClipError}: {
  clip:ClipSource; edit:ShotEdit; onClipError?:HybridProps['onClipError'];
}) {
  const {isRendering}=useRemotionEnvironment();
  const [failed,setFailed]=useState(false);
  const offset=Math.max(0,Math.min(edit.offset,clip.frames-1));
  const box=edit.layout==='split' ? {left:0,top:0,width:'39.5%',height:'84%'} :
    edit.layout==='inset' ? {left:'2%',top:'2.5%',width:'21%',height:'21%',border:'6px solid #9ce0cc',boxShadow:'0 8px 28px #0008'} :
    {inset:0};
  const fail=useCallback(()=>{
    setFailed(true);
    onClipError?.('镜头视频无法播放，请检查素材或切回原动画');
  },[onClipError]);
  return <div style={{position:'absolute', ...box, boxSizing:'border-box', background:'#101728', overflow:'hidden'}}>
    {failed ? <AbsoluteFill style={{justifyContent:'center',alignItems:'center',color:'white',fontSize:32}}>
      镜头视频无法播放
    </AbsoluteFill> :
    <Loop layout="none" durationInFrames={clip.frames-offset}>
      <OffthreadVideo name="替换素材" muted pauseWhenBuffering acceptableTimeShiftInSeconds={.08} src={clip.src}
        trimBefore={offset} onError={isRendering ? undefined : fail}
        style={{display:'block',width:'100%',height:'100%',objectFit:edit.fit}}/>
    </Loop>}
  </div>;
}

function Caption({film,shot,edit}:{film:Film; shot:Beat; edit:ShotEdit}) {
  const {fps}=useVideoConfig();
  const ms=Math.round((shot.from+useCurrentFrame())*1000/fps);
  const i=film.captions.findIndex(c=>ms>=c.startMs&&ms<c.endMs);
  if(i<0) return null;
  const value=edit.captions.lines[i] ?? film.captions[i].text;
  if(!value) return null;
  const width=Math.max(1,textWidth(value));
  return <div style={{position:'absolute',left:0,right:0,bottom:'4.5%',textAlign:'center'}}>
    <span style={{display:'inline-block',maxWidth:'94%',boxSizing:'border-box',background:'#081221e8',color:'#fff8e0',
      borderRadius:16,padding:'16px 34px',fontSize:width>35 ? Math.min(46,3050/width) : Math.min(64,1630/width),
      fontWeight:700,lineHeight:1.25,overflowWrap:'anywhere'}}>{value}</span>
  </div>;
}

function Notes({edit}:{edit:ShotEdit}) {
  const f=useCurrentFrame();
  const {board,number}=edit;
  const hasBoard=board.visible && !!(board.title||board.text);
  const showNumber=number.visible && !!number.text && f>=number.from;
  if(!hasBoard && !showNumber) return null;
  // With a split, put notes above the clip instead of obscuring the animated example.
  const side=edit.layout==='split'?{left:'2%'}:{right:'3%'};
  return <div style={{position:'absolute',...side,top:'4%',maxWidth:680,display:'flex',flexDirection:'column',
    alignItems:edit.layout==='split'?'flex-start':'flex-end',gap:16,color:'#fff7de',fontWeight:700}}>
    {hasBoard && <div style={{width:650,padding:'28px 34px',boxSizing:'border-box',background:'#102636f5',
      border:'3px solid #5ba899',borderTop:'9px solid #87e9ca',borderRadius:14,lineHeight:1.34,overflowWrap:'anywhere'}}>
      {board.title && <div style={{color:'#8fe9d0',fontSize:Math.min(52,1040/Math.max(1,textWidth(board.title)))}}>
        {board.title}</div>}
      {board.text && <div style={{fontSize:Math.min(48,2540/Math.max(1,textWidth(board.text))),marginTop:board.title?14:0}}>
        {board.text}</div>}
    </div>}
    {showNumber && <div style={{background:'#121a32f7',border:'4px solid #ffd08b',borderRadius:14,padding:'8px 32px 16px',
      color:'#ffd08b',fontVariantNumeric:'tabular-nums',fontSize:Math.min(112,548/Math.max(1,textWidth(number.text))),
      lineHeight:1.2,overflowWrap:'anywhere'}}>{number.text}</div>}
  </div>;
}

function EditedShot({film,index,edit,clip,onClipError}:{
  film:Film;index:number;edit:ShotEdit;clip?:ClipSource;onClipError?:HybridProps['onClipError'];
}){
  const f=useCurrentFrame();
  const {start,end}=edit.span??{start:0,end:film.shots[index].frames};
  const active=!!clip && f>=start && f<end;
  const split=active&&edit.layout==='split',replace=active&&edit.layout==='replace';
  const separateCaptions=split || replace || Object.keys(edit.captions.lines).length>0;
  return <>
    {!replace && <AnimatedScene film={film} index={index} edit={edit} split={split} separateCaptions={separateCaptions}/>}
    {clip && <Sequence from={start} durationInFrames={end-start} premountFor={Math.min(12,start)}>
      <Footage key={clip.src} clip={clip} edit={edit} onClipError={onClipError}/>
    </Sequence>}
    <Notes edit={edit}/>
    {separateCaptions && edit.captions.visible && <Caption film={film} shot={film.shots[index]} edit={edit}/>}
  </>;
}

export function HybridVisual({film,edits,clips,onClipError}:HybridProps) {
  return <AbsoluteFill style={{background:'#101728',fontFamily:font,overflow:'hidden'}}>
    {film.shots.map((shot,i)=>{
      const edit=edits[i];
      const clip=edit.layout!=='original' && edit.clipId ? clips[edit.clipId] : undefined;
      return <Sequence key={i} name={shot.title} from={shot.from} durationInFrames={shot.frames}
        premountFor={clip ? 12 : 0}>
        <EditedShot film={film} index={i} edit={edit} clip={clip} onClipError={onClipError}/>
      </Sequence>;
    })}
  </AbsoluteFill>;
}
