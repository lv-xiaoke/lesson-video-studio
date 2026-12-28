'use client';
import {LocalSpeechControls} from '../voices/LocalSpeechControls';
import {defaultSpeech,legacySpeech,localModels,speechLabel,type LocalSpeech} from '@/shared/local-speech';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {clock,FPS,sceneNames,type Detail,type Phase,type Film} from '@/shared/pixel';
import {locations,cast,storyFrame} from '@/shared/noodle';
import {StageView} from '@/video/pixel/noodle/StageView';
import {StoryFrame} from '@/video/pixel/scenes';
import {StudioArt} from './StudioArt';
import {artNames,sourceName,planFor,traitLabels,type Draft} from '@/shared/reference';
import {fromSource,studio,poster,problem as errorText} from '../studio/api';
import {ConfirmRemoval,Icon} from '../studio/ui';
import '../studio/workbench.css';
import ui from './pixel.module.css';

const steps:{name:Phase;label:string}[]=[
  {name:'plan',label:'写稿分镜'},{name:'voice',label:'本地配音'},{name:'cut',label:'剪辑混音'},
  {name:'render',label:'动画渲染'},{name:'check',label:'成片检查'}
];
const downloads=[
  ['poster.png','封面 PNG'],['captions.srt','字幕 SRT'],['script.txt','口播稿 TXT'],
  ['storyboard.jpg','分镜图 JPG'],['timeline.json','时间轴 JSON'],['quality.json','检查报告']
];
function Still({film,index}:{film:Film;index:number}){
  const shot=film.shots[index];
  const f=storyFrame(shot);
  if(shot.stage)return <StageView shot={shot} f={f} src={'/pixel/noodle/'+shot.stage.set+'.png'}/>;
  return <StoryFrame frame={{shot,f,g:f+shot.from}} index={index} film={film}/>;
}

export function Screening({id}:{id:string}){
  const [movie,setMovie]=useState<Detail>();
  const [deleting,setDeleting]=useState(false);
  async function reuse(kind:'reference'|'board'){
    setWorking(true);setProblem('');
    try{
      if(kind==='reference')window.location.assign('/?ref='+(await fromSource(id,'movie')).id);
      else window.location.assign('/?view=works&tab=draft&draft='+(await studio<Draft>('copyBoard',{id})).id);
    }catch(e){setProblem(errorText(e));setWorking(false)}
  }
  const [problem,setProblem]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [redub,setRedub]=useState(false);
  const [speech,setSpeech]=useState<LocalSpeech>(defaultSpeech);
  const [working,setWorking]=useState(false);
  const [at,setAt]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [videoError,setVideoError]=useState(false);
  const player=useRef<HTMLVideoElement>(null),list=useRef<HTMLDivElement>(null);
  const deck=useRef<HTMLDivElement>(null);
  const [time,setTime]=useState(0);
  const [muted,setMuted]=useState(false);
  const [expanded,setExpanded]=useState(false);
  useEffect(()=>{
    const onChange=()=>setExpanded(document.fullscreenElement===deck.current&&!!deck.current);
    document.addEventListener('fullscreenchange',onChange);
    return ()=>document.removeEventListener('fullscreenchange',onChange);
  },[]);
  async function fullscreen(){
    if(!player.current||!deck.current)return;
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(deck.current.requestFullscreen)await deck.current.requestFullscreen();
      else (player.current as HTMLVideoElement & {webkitEnterFullscreen?:()=>void}).webkitEnterFullscreen?.();
    }catch{player.current.controls=true}
  }
  function scrub(next:number){
    const v=player.current;
    if(!v)return;
    v.currentTime=Math.max(0,Math.min(movie?.brief.seconds??0,next));
    syncPlayer();
  }
  function key(e:React.KeyboardEvent<HTMLVideoElement>){
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    switch(e.key.toLowerCase()){
      case ' ':case 'enter':playback();break;
      case 'arrowleft':scrub(e.currentTarget.currentTime-5);break;
      case 'arrowright':scrub(e.currentTarget.currentTime+5);break;
      case 'm':setMuted(v=>!v);break;
      case 'f':void fullscreen();break;
      default:return;
    }
    e.preventDefault();
  }
  const base='/api/pixel/'+encodeURIComponent(id);
  useEffect(()=>{
    let active=true,timer:ReturnType<typeof setTimeout>;
    const ctrl=new AbortController();
    async function sync(){
      let refresh=2100;
      try{
        const r=await fetch(base,{cache:'no-store',signal:ctrl.signal});
        if(r.status===404){if(active)setProblem('找不到这条短片，请返回工作台。');return}
        if(!r.ok)throw new Error();
        const data:Detail=await r.json();
        if(!active)return;
        setMovie(data);setProblem('');
        if(data.status==='failed'||data.status==='succeeded')return;
      }catch{if(active){setProblem('工作台连接中断，正在重新连接…');refresh=5000}}
      if(active)timer=setTimeout(sync,refresh);
    }
    void sync();
    return ()=>{active=false;clearTimeout(timer);ctrl.abort()};
  },[base,attempt]);
  const ready=movie?.status==='succeeded',failed=movie?.status==='failed';
  useEffect(()=>{
    if(ready)setAt(0);
  },[ready]);
  useEffect(()=>{
    const box=list.current;
    const row=box?.children[at] as HTMLElement|undefined;
    if(!box||!row)return;
    if(row.offsetTop<box.scrollTop||row.offsetTop+row.offsetHeight>box.scrollTop+box.clientHeight)
      box.scrollTop=row.offsetTop-box.clientHeight/3;
  },[at,ready]);
  async function remaster(settings?:LocalSpeech){
    if(working)return;
    setWorking(true);setProblem('');
    try{
      const response=await fetch(base,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'remaster',speech:settings})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'重制失败');
      window.location.assign('/pixel/'+data.id);
    }catch(e){setWorking(false);setProblem(e instanceof Error?e.message:'重制失败')}
  }
  const allowPolish=!movie?.draftId&&!movie?.brief.story&&!movie?.sourceId&&movie?.board&&!movie.hasEdit&&(movie.phase==='cut'||!movie.brief.polish);
  async function resume(){
    setWorking(true);setProblem('');
    try{
      const r=await fetch(base,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({polish:!!allowPolish})});
      const data=await r.json();
      if(!r.ok)throw new Error(data.error||'没有恢复影片');
      setMovie(data);setAttempt(i=>i+1);setAt(0);
    }catch(e){setProblem(e instanceof Error?e.message:'继续制作失败')}
    finally{setWorking(false)}
  }
  function seek(i:number){
    if(!movie?.board?.shots[i])return;
    setAt(i);
    if(ready&&movie.film&&player.current){
      player.current.currentTime=(movie.film.shots[i].from+Math.max(8,movie.film.shots[i].first))/FPS;
    }
  }
  function syncPlayer(){
    if(!player.current||!movie?.film)return;
    setTime(player.current.currentTime);
    const frame=Math.round(player.current.currentTime*FPS);
    const n=movie.film.shots.findLastIndex(s=>s.from<=frame);
    setAt(Math.max(0,n));
  }
  function playback(){
    const video=player.current;
    if(!video)return;
    if(video.paused)void video.play().catch(()=>setVideoError(true));else video.pause();
  }
  const percent=Math.floor((movie?.progress||0)*100);
  const shots=movie?.board?.shots;
  const film=movie?.film,report=movie?.report;
  const phase=steps.findIndex(s=>s.name===movie?.phase);
  const rowCount=Math.ceil((shots?.length||1)/3);
  const selected=shots?.[at];
  return <div>
    <header className={'home-header '+ui.nav}>
      <Link href="/" className="brand">知帧<span>短片放映室</span></Link>
      <Link href="/" className={ui.back}>← 返回工作台</Link>
    </header>
    <main className={ui.shell}>
      {problem&&<p role="alert" className={ui.problem}>{problem}</p>}
      {!movie&&!problem&&<p>正在打开短片…</p>}
      {movie&&<>
        <div className={ui.filmHead}>
          <div>
            <div className={ui.band}><span className={ui.light}/>{ready?'已完成':failed?'已暂停':movie.status==='queued'?'已排队':'正在制作'} <i/>{movie.brief.seconds} 秒 <i/> 1080p {shots&&<><i/>{shots.length} 镜</>}</div>
            <h1>{movie.title}</h1>
            {movie.board&&<p>{movie.board.summary}</p>}
          </div>
          <div className={ui.actions}>
          {movie.versions&&movie.versions.length>1&&
            <label>版本<select aria-label="切换影片版本" value={id} onChange={e=>window.location.assign('/pixel/'+e.target.value)}>
              {movie.versions.map((v,i)=><option key={v.id} value={v.id}>第 {v.version??i+1} 版 · {localModels[v.provider]}{v.status==='failed'?' · 已暂停':v.status==='succeeded'?'':' · 制作中'}</option>)}
            </select></label>}
          {ready&&<button className={ui.remake} disabled={working} aria-expanded={redub}
            onClick={()=>setRedub(v=>!v)}>重新配音</button>}
          {ready&&<button className={ui.remake} disabled={working} onClick={()=>void remaster()}
            title="保留分镜和有效录音，自动复听再导出一版。全程在本机完成，不请求云端导演。">本地重制</button>}
          {ready&&<a href={base+'/film.mp4?download=1'} download className={ui.go}>
            <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M10 1v12m-5-5l5 5 5-5M3 13v5h14v-5"/></svg>
            下载 MP4
          </a>}
          </div>
        </div>
        {(ready||failed)&&<div className="zzStudio film-operations">
          <span>第 {movie.version??1} 版 · {movie.brief.story?'面馆短剧':artNames[planFor(movie.brief).style]}</span>
          {ready&&film&&<Link className="link" href={'/pixel/'+id+'/hybrid'}><Icon name="edit"/>混合制作</Link>}
          {ready&&<button className="link" disabled={working} onClick={()=>reuse('reference')}><Icon name="use"/>用这版做新片</button>}
          {ready&&!movie.brief.story&&<button className="link" disabled={working} onClick={()=>reuse('board')}><Icon name="edit"/>复制分镜再改</button>}
          <button className="link subtle danger-text" disabled={working} onClick={()=>setDeleting(true)}><Icon name="trash"/>删除第 {movie.version??1} 版</button>
          {deleting&&<ConfirmRemoval item={{kind:'movie',id,title:movie.title,createdAt:movie.createdAt,others:(movie.versions?.length??1)-1,poster:ready?poster(id):undefined,seconds:movie.brief.seconds,version:movie.version}}
            cancel={()=>setDeleting(false)} done={()=>window.location.assign('/?view=works&removed='+id)}/>}
        </div>}
        {ready&&redub&&<section className={ui.redub} aria-label="重新配音">
          <div className={ui.redubHead}>
            <div><strong>重新配音</strong><span>沿用原分镜和「{movie.voiceName}」，仅在本机生成新版本，保留原片。</span></div>
            <button className={ui.go} disabled={working} onClick={()=>void remaster(speech)}>{working?'正在提交…':'生成新版本'}</button>
          </div>
          <LocalSpeechControls value={speech} onChange={setSpeech} disabled={working} voiceId={movie.brief.voiceId}
            sample={shots?.[0]?.lines.join('')}/>
        </section>}
        {!ready&&<section aria-label="制作进度" className={ui.progressBox}>
          <div className={ui.stepper}>
            {steps.map(({name,label},i)=><div key={name} className={i===phase?ui.now:i<phase?ui.past:''}>
              <b>{i<phase?'✓':i+1}</b>{(movie.sourceId||movie.draftId)&&name==='plan'?'复用分镜':label}
            </div>)}
          </div>
          <progress max={100} value={percent} aria-label="制作完成度"/>
          <div role="status" className={ui.progressNote}><span>{movie.message}</span><strong>{percent}%</strong></div>
          {failed?<div className={ui.retry}>
            <span>{allowPolish?'保留原分镜，授权按需精简一次，可能产生模型费用。':movie.hasEdit&&!movie.film?'已保存精简稿，继续制作将复用现有回复。':movie.board?'保留了已完成的分镜，继续制作会复用有效录音。':movie.hasReply?'导演回复已保存，可在修复问题后重新校验。若要更换选题，请返回工作台。':'本机没有可复用的分镜，重新生成可能再次产生模型费用。'}</span>
            <button className={ui.go} disabled={working} onClick={()=>void resume()}>{working?'正在提交…':allowPolish?'精简后继续':movie.board?'继续制作':movie.hasReply?'重新校验':'重新生成分镜'}</button>
          </div>:<small>制作在本机后台运行。可离开页面，在工作台「我的作品」里查看进度。</small>}
        </section>}
        <div className={ui.cinema}>
          <section aria-label="短片预览" className={ui.screen}>
            <div className={ui.deck} ref={deck}>
            <div className={ui.still}>
              {ready?<video key={id} playsInline preload="metadata" ref={player} muted={muted}
                tabIndex={0} onClick={playback} onKeyDown={key} poster={base+'/poster.png'} src={base+'/film.mp4'}
                onTimeUpdate={syncPlayer} onSeeked={syncPlayer} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
                onError={()=>setVideoError(true)} aria-label={'播放 '+movie.title}/>:
                film&&film.shots[at]?<Still film={film} index={at}/>:<StudioArt/>}
              {!ready&&<span className={ui.badge}>{film?'静帧预览':'正在准备画面'}</span>}
            </div>

            {ready&&<div className={ui.bar}>
              <button className={ui.toggle} onClick={playback} aria-label={playing?'暂停':'播放'}>
                <svg width="17" height="17" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
                  <path d={playing?'M3 2h4v14H3zM11 2h4v14h-4z':'M3 1v16l14-8Z'}/>
                </svg>
              </button>
              <span>{clock(time)}</span>
              <input aria-label="播放进度" type="range" min={0} max={movie.brief.seconds} step={.1} value={time}
                aria-valuetext={clock(time)+' / '+clock(movie.brief.seconds)} onChange={e=>scrub(+e.target.value)}/>
              <span>{clock(movie.brief.seconds)}</span>
              <button aria-label={muted?'取消静音':'静音'} onClick={()=>setMuted(!muted)}>
                <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M2 7h4l5-4v14l-5-4H2z"/><path d={muted?'M14 7l5 6m-5 0l5-6':'M14 7q3 3 0 6M16 4q5 6 0 12'}/>
                </svg>
              </button>
              <button onClick={()=>void fullscreen()} aria-label={expanded?'退出全屏':'全屏播放'}>
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d={expanded?'M1 7h6V1M1 13h6v6M13 1v6h6M13 19v-6h6':'M2 8V2h6m4 0h6v6M2 12v6h6m4 0h6v-6'}/>
                </svg>
              </button>
            </div>}
          </div>
            {videoError&&<p role="alert" className={ui.problem}>当前浏览器无法播放这段视频，可以下载 MP4 在本地打开。</p>}
            {film&&<div className={ui.strip} aria-label="影片时间轴">{film.shots.map((s,i)=><button type="button" onClick={()=>seek(i)}
              key={s.from} aria-label={'定位到第 '+(i+1)+' 镜'} aria-current={at===i} title={s.title}
              style={{flexGrow:s.frames}}/>)}</div>}
            {selected&&<div className={ui.transport}>
              <div>
                <button onClick={()=>seek(at-1)} disabled={at===0} aria-label="上一镜">‹</button>
                <button onClick={()=>seek(at+1)} disabled={at+1===(shots?.length||0)} aria-label="下一镜">›</button>
              </div>
              <strong>{String(at+1).padStart(2,'0')}　{selected.title}</strong>
              <span>{selected.stage?locations[selected.stage.set]:sceneNames[selected.scene]}</span>
            </div>}
            {ready&&<div className={ui.assets}>
              {downloads.map(([asset,label])=><a href={base+'/'+asset+'?download=1'} download key={asset}>{movie.brief.story&&asset==='script.txt'?'对白稿 TXT':label}</a>)}
            </div>}
          </section>
          <aside className={ui.shots}>
            <div className={ui.listTitle}><h2>{movie.brief.story?'分镜与对白':'分镜与口播'}</h2><span>{shots?shots.length+' 镜':'构思中'}</span></div>
            <div ref={list} className={ui.rows}>
              {!shots&&<p>{failed?'本次未生成分镜。':movie.sourceId?'正在读取原片分镜和本地音色。':'导演正在把你的想法拆成镜头，完成后会显示每一镜的画面安排和旁白。'}</p>}
              {shots?.map((s,i)=>{
                const t=film?.shots[i];
                return <button key={i} className={ui.row} onClick={()=>seek(i)} aria-current={at===i}>
                  {ready?<span aria-hidden="true" className={ui.frame} style={{
                    backgroundImage:'url('+base+'/storyboard.jpg)',backgroundSize:'300% '+rowCount*100+'%',
                    backgroundPosition:(i%3)*50+'% '+Math.floor(i/3)*100/(rowCount-1)+'%'}}/>:
                    <span className={ui.ordinal}>{String(i+1).padStart(2,'0')}</span>}
                  <span className={ui.copy}>
                    <span><strong>{s.title}</strong><time>{t?clock(t.from/FPS):s.stage?locations[s.stage.set]:sceneNames[s.scene]}</time></span>
                    <span>{s.stage&&cast[s.stage.speaker]+' · '}{s.lines.join('')}</span>
                  </span>
                </button>
              })}
            </div>
          </aside>
        </div>
        {report?.listening&&<div className={ui.listening}>
          <strong>本地校音</strong>
          <span>复听 {report.listening.checked} / {report.segments??report.voiceCount} 段</span>
          <span>重录 {report.listening.retakes} 段，采用 {report.listening.replaced} 段</span>
          {report.listening.reviewLines.length>0&&<span>建议复核
            {report.listening.reviewLines.map(n=><button key={n} onClick={()=>scrub((report.segmentStarts?.[n-1]??film?.captions[n-1]?.startMs??0)/1000)}>第 {n} 段</button>)}
          </span>}
        </div>}
        <section className={ui.record}>
          <div><b>创作要求</b><span>{movie.brief.prompt}</span></div>
          {movie.brief.reference&&<div><b>参考视频</b><span>《{sourceName(movie.brief.reference)}》 · {traitLabels(movie.brief.reference)}</span></div>}
          <div><b>分镜导演</b><span>{movie.draftId?'已确认分镜 · 修订 '+movie.draftRevision:movie.sourceId?'沿用原分镜 · 本地重制':(movie.brief.engine==='deerflow'?'DeerFlow · ':'')+movie.model}
            {!movie.sourceId&&!movie.draftId&&movie.usage&&' · '+(movie.usage.promptTokens+movie.usage.completionTokens).toLocaleString('zh-CN')+' tokens'}</span></div>
          <div><b>{movie.brief.story?'本地配音':'本地旁白'}</b><span>{speechLabel(movie.brief.speech??legacySpeech)} · {movie.voiceName}
            {report&&<> · {report.segments??report.voiceCount} 段 · {report.voiceCount} 条字幕</>}
            {report&&Math.abs(report.speed-(movie.brief.speech?.speed??1))>.001&&<> · 成片 {report.speed.toFixed(2)}×</>}</span></div>
          {report&&<div><b>导出检查</b><span>{report.frames} 帧 · {report.blackFrames} 黑帧 · 48 kHz 立体声 · {(report.bytes/1048576).toFixed(1)} MB</span></div>}
        </section>
      </>}
    </main>
  </div>
}
