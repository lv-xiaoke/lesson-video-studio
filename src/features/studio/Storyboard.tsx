'use client';
import {useState,useMemo,useRef,useEffect,type Dispatch,type SetStateAction} from 'react';
import {sceneNames,places,props,cameras,moods,actions,FPS,clock,type Board,type Brief,type HomeInfo,type Film,type Shot,type Movie} from '@/shared/pixel';
import {artNames,sourceName,storyNames,planFor,traitLabels,type Draft,type Art} from '@/shared/reference';
import {demonstrationLabel} from '@/shared/demonstration';
import {graphicNames,inferGraphic,type Graphic} from '@/shared/diagrams';
import {examples,offlineBoard,previewFilm} from '@/shared/storyboard';
import {defaultSpeech,localModels} from '@/shared/local-speech';
import {StoryFrame} from '@/video/pixel/scenes';
import {SpeechFields} from '../voices/LocalSpeechControls';
import {studio,problem,type Submission} from './api';
import {Icon,Modal,Select} from './ui';

export type EditSession={brief:Brief;submission?:Submission;draft?:Draft};
const pad=(n:number)=>String(n).padStart(2,'0');
const seconds=(n:number)=>Number((n/FPS).toFixed(1))+' 秒';

function Animatic({film,position,update,wide,expand}:{film:Film;position:number;update:Dispatch<SetStateAction<number>>;wide:boolean;expand:()=>void}){
  const [playing,play]=useState(false);
  const [g,frame]=useState(0),cursor=useRef(0);
  const last=film.frames-1;
  const index=Math.max(0,film.shots.findLastIndex(s=>s.from<=g));
  const shot=film.shots[index];
  // At a cut preview the worked result (or skip the opening wipe),
  // keeping the real cursor so playback always starts from the selected position.
  const demo=film.demonstrations?.[index];
  const still=demo?Math.max(0,shot.frames-5):Math.min(18,Math.floor(shot.frames*.32));
  const f=!playing&&g===shot.from?still:g-shot.from;
  function jump(to:number){
    const value=Math.min(last,Math.max(0,to));
    frame(value);cursor.current=value;
  }
  useEffect(()=>{
    if(index!==position){
      play(false);jump(film.shots[position].from);
    }
  },[position]);
  useEffect(()=>{
    if(!playing)return;
    let handle=0;
    const at=performance.now(),initial=cursor.current;
    const tick=(t:number)=>{
      const next=Math.min(last,initial+Math.floor(Math.max(t-at,0)*FPS/1000));
      jump(next);
      const i=film.shots.findLastIndex(s=>s.from<=next);
      update(i);
      if(next===last)play(false);else handle=requestAnimationFrame(tick);
    };
    handle=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(handle);
  },[playing,film]);
  function seek(to:number){
    play(false);jump(to);
    update(Math.max(0,film.shots.findLastIndex(s=>s.from<=to)));
  }
  return <div className={'animatic'+(wide?' theater':'')}>
    <div className="movie-area"><StoryFrame film={film} index={index} frame={{shot,g:shot.from+f,f}}/></div>
    <div className="transport">
      <button aria-label="上一镜" disabled={!index} onClick={()=>seek(film.shots[index-1].from)}><Icon name="back" size={15}/></button>
      <button aria-label={playing?'暂停分镜':'播放分镜'} onClick={()=>{if(g===last)seek(0);play(!playing)}}><Icon name={playing?'pause':'play'} size={15}/></button>
      <button aria-label="下一镜" disabled={index===film.shots.length-1} onClick={()=>seek(film.shots[index+1].from)}><Icon name="next" size={15}/></button>
      {clock(g===last?film.frames/FPS:g/FPS)}<input aria-label="分镜进度" type="range" min="0" max={last} value={g} onChange={e=>seek(+e.target.value)}/>{clock(film.frames/FPS)}
      <button aria-label={wide?'缩小分镜':'放大分镜'} onClick={expand}><Icon name={wide?'close':'expand'} size={15}/></button>
    </div>
  </div>
}
function saveText(film:Film,brief:Brief){
  const ref=brief.reference,plan=planFor(brief);
  const description=[film.title,film.summary,brief.seconds+' 秒 · '+film.shots.length+' 镜 · '+artNames[plan.style]+' · '+storyNames[plan.structure],
    ref?'参考《'+sourceName(ref)+'》的'+traitLabels(ref):'独立创作','以下为预览时间，成片会按实际口播调整。'];
  for(const [i,s] of film.shots.entries()){
    const demo=film.demonstrations?.[i];
    const art=demo?demonstrationLabel(demo):plan.style==='pixel'&&!s.graphic?[places[s.place as keyof typeof places],cameras[s.camera],props[s.prop],actions[s.action]].join(' · '):graphicNames[inferGraphic(s,film.title)];
    description.push('',pad(i+1)+'  '+clock(s.from/FPS)+'  '+seconds(s.frames)+'  '+s.title+'  /  '+sceneNames[s.scene],
      art+'  /  '+s.left+'  /  '+s.right,s.lines.join('')||'（待填写）');
  }
  const url=URL.createObjectURL(new Blob(['\ufeff'+description.join('\r\n')],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;a.download=(film.title||'知帧').replace(/[\\/:*?"<>|]/g,'-')+'-分镜.txt';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function ShotFields({shot:s,index,last,pixel,change}:{shot:Shot;index:number;last:number;pixel:boolean;change:(patch:Partial<Shot>)=>void}){
  return <div className="shot-config">
    <label>镜头标题<input type="text" maxLength={16} value={s.title} onChange={e=>change({title:e.target.value})}/></label>
    <label>场景<Select label="场景" value={s.scene} entries={sceneNames} change={v=>change({scene:v})} disabled={index===0||last===index}/></label>
    <label>画面短语一<input type="text" maxLength={11} value={s.left} onChange={e=>change({left:e.target.value})}/></label>
    <label>画面短语二<input type="text" maxLength={11} value={s.right} onChange={e=>change({right:e.target.value})}/></label>
    {pixel&&!s.graphic&&<>
      <label>布景<Select label="布景" value={s.place} entries={places} change={v=>change({place:v})}/></label>
      <label>道具<Select label="道具" value={s.prop} entries={props} change={v=>change({prop:v})}/></label>
      <label>景别<Select label="景别" value={s.camera} entries={cameras} change={v=>change({camera:v})}/></label>
      <label>角色动作<Select label="角色动作" value={s.action} entries={actions} change={v=>change({action:v})}/></label>
      <label>表情<Select label="表情" value={s.mood} entries={moods} change={v=>change({mood:v})}/></label>
    </>}
  </div>
}

export function Storyboard({session,home,close,saved,write}:{
  session:EditSession;home:HomeInfo;close:()=>void;saved:(d:Draft)=>void;write:()=>void;
}){
  const [brief,setBrief]=useState<Brief>(session.brief);
  const [draft,setDraft]=useState(session.draft);
  const [board,setBoard]=useState<Board>(()=>draft?.board??offlineBoard(session.brief));
  const [position,update]=useState(0),[wide,expand]=useState(false);
  const [tab,setTab]=useState<'voice'|'draw'|'film'>('voice');
  const [error,setError]=useState(''),[message,setMessage]=useState('');
  const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState<'leave'|'produce'|'write'>();
  const list=useRef<HTMLDivElement>(null);
  const film=useMemo(()=>previewFilm(board,brief),[board,brief]);
  const voice=home.voices.find(v=>v.id===brief.voiceId);
  const speech=brief.speech??defaultSpeech;
  const ref=brief.reference;
  const plan=planFor(brief,board.shots.length),pixel=plan.style==='pixel';
  const s=board.shots[position];
  const lengths=board.shots.map(v=>v.lines.join('').replace(/[\p{P}\s]/gu,'').length);
  const count=lengths.reduce((a,b)=>a+b,0);
  const blanks=lengths.filter(n=>n===0).length;
  const long=lengths.findIndex(n=>n>46);
  const budget=[Math.ceil(brief.seconds*2.09),Math.floor(brief.seconds*4.47)];
  const notice=blanks?'还有 '+blanks+' 镜待写讲稿':long>=0?'第 '+(long+1)+' 镜较长，建议缩短':count<budget[0]||count>budget[1]?'建议调整到 '+budget.join('～')+' 字':'可核对后制作';
  const demo=film.demonstrations?.[position];
  const textName=(pixel?'像素场景':'自动 · '+graphicNames[inferGraphic({...s,graphic:undefined},board.title)]);
  const custom=!draft&&!examples.includes(brief.prompt);
  const overflow=custom&&brief.prompt.split(/\r?\n/).filter(x=>x.trim()).length>board.shots.length+1;
  const resetNotice=()=>{setError('');setMessage('')};
  useEffect(()=>{
    const wrap=list.current,child=wrap?.children[position] as HTMLElement|undefined;
    if(!child||!wrap)return;
    const diff=child.getBoundingClientRect().top-wrap.getBoundingClientRect().top;
    if(diff<0)wrap.scrollTop+=diff-1;
    else if(diff+child.offsetHeight>wrap.clientHeight)wrap.scrollTop+=diff+child.offsetHeight-wrap.clientHeight+1;
  },[position]);
  useEffect(()=>{
    if(!dirty)return;
    const leave=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
    window.addEventListener('beforeunload',leave);
    return ()=>window.removeEventListener('beforeunload',leave);
  },[dirty]);
  function changed(){setDirty(true);resetNotice()}
  function change(patch:Partial<Shot>){
    changed();setBoard({...board,shots:board.shots.map((v,i)=>i===position?{...v,...patch}:v)});
  }
  function setOptions(patch:Partial<Brief>){changed();setBrief({...brief,...patch})}
  function exit(){if(wide)expand(false);else if(dirty)setConfirm('leave');else close()}
  async function commit(produce:boolean){
    if(busy)return;
    if(overflow){setError('粘贴的讲稿比镜头多。请返回调整，在每一镜中合并讲稿后再保存。');setConfirm(undefined);return}
    setBusy(true);setError('');setMessage('');setConfirm(undefined);
    try{
      const settings={voiceId:brief.voiceId,speech:brief.speech,visual:brief.visual};
      const next=draft?(dirty?await studio<Draft>('editDraft',{id:draft.id,changes:{board,revision:draft.revision,...settings}}):draft):
        await studio<Draft>('draft',{brief:{...session.submission,...settings},board});
      setDraft(next);setBrief(next.brief);setBoard(next.board!);setDirty(false);saved(next);
      if(produce){
        const movie=await studio<Movie>('produce',{id:next.id,revision:next.revision});
        window.location.assign('/pixel/'+movie.id);return;
      }
      setMessage('已保存到「我的作品 · 分镜草稿」');
    }catch(e){setError(problem(e))}
    setBusy(false);
  }
  return <>
    <Modal size={'board-dialog'+(wide?' show-wide':'')} title={draft?'编辑分镜':'分镜预览'} busy={busy} close={exit}
      foot={<><button className="link left" onClick={exit} disabled={busy}><Icon name="back"/>{wide?'继续编辑':draft?'返回工作台':'返回调整'}</button>
        <button className="link export-txt" onClick={()=>saveText(film,brief)}>导出 TXT</button>
        {custom&&home.configured&&<button className="outline" disabled={busy} onClick={()=>dirty?setConfirm('write'):write()}><Icon name="spark"/>AI 写分镜</button>}
        <button className="outline" disabled={busy} onClick={()=>commit(false)}><Icon name="store"/>{busy?'处理中…':'保存草稿'}</button>
        <button className="primary" disabled={busy} onClick={()=>{if(blanks){setTab('voice');update(lengths.indexOf(0));setError('请补全每一镜的讲稿，再确认制作。');return}
          if(!voice){setTab('film');setError('请在「全片」里选择可用音色。');return}setConfirm('produce')}}><Icon name="film"/>确认制作</button></>}>
      <div className="board-top"><h3 title={board.title}>{board.title||'未命名短片'}</h3>
        <p>{[brief.seconds+' 秒',board.shots.length+' 镜',voice?.name||'未选音色',storyNames[plan.structure],artNames[plan.style]].join(' · ')}</p></div>
      <div className={'notice'+(error?' warn':'')} role={error?'alert':'status'}>{error||message||(overflow?<>讲稿超过 {board.shots.length} 镜。请合并多余行，或返回调整时长和节奏。已保留原输入。</>:<>
        {ref&&<>参考《{sourceName(ref)}》的{traitLabels(ref)}。 </>}{draft?.usage&&<>导演用量 {(draft.usage.promptTokens+draft.usage.completionTokens).toLocaleString('zh-CN')} tokens。 </>}{custom&&blanks?'这是可填写的分镜框架。可以自己写讲稿，或让 AI 按选题写一份。':
        (draft||custom?'':'内置讲稿示例。')+'静音预览，成片时根据实际配音微调时间。'}</>)}</div>
      <fieldset className="workspace" disabled={busy}>
        <div className="shot-editor">
          <Animatic film={film} position={position} update={update} wide={wide} expand={()=>expand(!wide)}/>
          <div className="segment-row"><b>第 {position+1} 镜 · {s.title}</b>
            <div className="tabs">{(['voice','draw','film'] as const).map((t,i)=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{['讲稿','画面','全片'][i]}</button>)}</div>
          </div>
          {tab==='voice'?<>
            <label>讲稿<textarea aria-label={'第 '+(position+1)+' 镜讲稿'} rows={2} disabled={busy} maxLength={88} placeholder="写下这一镜会说的话" value={s.lines.join('')} onChange={e=>change({lines:[e.target.value]})}/></label>
            <div className="script-length"><span>{lengths[position]} / 46 字</span><span>全片约 {count} 字 · {notice}</span></div>
          </>:tab==='draw'?<>
            <label>画面类型<Select label="画面类型" value={demo?'auto':s.graphic||(s.manualVisual?'':'auto')}
              entries={{auto:'按讲稿演示','':textName,...graphicNames}}
              change={v=>change(v==='auto'?{manualVisual:undefined,graphic:undefined}:{manualVisual:true,graphic:v as Graphic||undefined})}/></label>
            {demo?<p className="hint">随口播演示 · {demonstrationLabel(demo)}。修改讲稿会同步更新画面。选其他画面类型可手动指定。</p>:
              !s.manualVisual&&!s.graphic&&<p className="hint">本镜使用{textName}。口播有明确的数量变化、页码核对、传递或步骤时可自动演示。</p>}
            <ShotFields index={position} last={board.shots.length-1} shot={s} pixel={pixel&&!demo} change={change}/>
          </>:<>
            <label>片名<input type="text" value={board.title} maxLength={36} onChange={e=>{changed();setBoard({...board,title:e.target.value})}}/></label>
            <label>梗概<textarea rows={2} value={board.summary} maxLength={150} onChange={e=>{changed();setBoard({...board,summary:e.target.value})}}/></label>
            <label>画风<Select label="分镜画风" value={plan.style} entries={artNames} disabled={!!ref?.style} change={(v:Art)=>setOptions({visual:v})}/></label>
            {ref?.style&&<p className="hint">画风来自当前分镜所用的参考片。取消勾选画面风格后可新建其他画风的分镜。</p>}
            <label>音色<Select label="配音音色" value={voice?.id||''} entries={{...(!voice?{'':'选择音色'}:{}),...Object.fromEntries(home.voices.map(v=>[v.id,v.name]))}} change={v=>setOptions({voiceId:v})}/></label>
            <SpeechFields value={speech} onChange={speech=>setOptions({speech})}/>
          </>}
        </div>
        <div className="shot-list" aria-label="分镜列表" ref={list}>{film.shots.map((shot,i)=>
          <button key={i} aria-current={i===position} type="button" onClick={()=>{update(i);if(tab==='film')setTab('voice')}}>
            <span className="number">{pad(i+1)}</span><span className="shot-title"><b>{shot.title||'未命名'}</b><small>{shot.lines.join('')||'待填写讲稿'}</small></span>
            <span className="shot-time">{clock(shot.from/FPS)}<small>{seconds(shot.frames)}</small></span>
          </button>)}</div>
      </fieldset>
    </Modal>
    {confirm&&<Modal size="confirm" title={confirm==='produce'?'用这一版分镜制作视频？':'还有修改未保存'} close={()=>setConfirm(undefined)} foot={<>
      <button className="outline" onClick={()=>setConfirm(undefined)}>继续编辑</button>
      {confirm==='produce'?<button className="primary" onClick={()=>commit(true)}>保存并开始制作</button>:
        <button className="primary danger" onClick={confirm==='write'?write:close}>放弃修改{confirm==='write'?'并重新写稿':''}</button>}
    </>}>
      {confirm==='produce'?<><b>{board.title}</b><p>{artNames[plan.style]} · {brief.seconds} 秒 · {voice?.name} · {localModels[speech.provider]}</p>
        <p>将使用当前讲稿和画面在本机配音、剪辑、渲染，不再调用导演模型。旧版本会保留。</p></>:<p>关闭后，本次未保存的讲稿和画面调整会丢失。</p>}
    </Modal>}
  </>
}
