'use client';
import {useState} from 'react';
import {durations,sameSource,type HomeInfo,type Brief,type Engine,type Seconds,type Movie} from '@/shared/pixel';
import {sourceName,planFor,selectTraits,readChoices,artNames,artNotes,storyNames,traits,traitLabels,allTraits,type Art,type Choice,type RefVideo} from '@/shared/reference';
import {examples} from '@/shared/storyboard';
import {storyIdea,storyTicket,ingredients,soups} from '@/shared/noodle';
import {StageView} from '@/video/pixel/noodle/StageView';
import {samplePlay} from '@/video/pixel/noodle/sample';
import {LocalSpeechControls} from '../voices/LocalSpeechControls';
import {defaultSpeech,localModels,readSpeech,type LocalSpeech} from '@/shared/local-speech';
import {Icon,Select,Modal} from './ui';
import {Price} from './Price';
import {RefPanel} from './References';
import {ready,problem,request,studio,type Submission} from './api';
import type {Handlers} from './Shelf';
import type {EditSession} from './Storyboard';
import type {Draft} from '@/shared/reference';

export type FormState={lesson:string;story:boolean;idea:string;engine:Engine;seconds:Seconds;voice:string;speech:LocalSpeech;
  polish:boolean;visual:Art;visualChosen?:boolean;choices:Choice;ref?:string};
export const initial:FormState={lesson:'',story:false,idea:storyIdea,seconds:30,voice:'',speech:defaultSpeech,engine:'deerflow',polish:true,visual:'pixel',choices:allTraits};
export const storageKey='zhizhen.composer.1';
export function restoreForm():FormState{
  try{
    const stored=JSON.parse(sessionStorage.getItem(storageKey)||'null');
    if(!stored||!durations.includes(stored.seconds)||!Object.hasOwn(artNames,stored.visual))return initial;
    const {lesson,story,idea,voice,ref,visual,seconds}=stored;
    if([lesson,idea,voice].some(v=>typeof v!=='string'||v.length>500))return initial;
    return {lesson,visualChosen:!!stored.visualChosen,story:!!story,idea,voice,ref:typeof ref==='string'?ref:undefined,visual,seconds,speech:readSpeech(stored.speech),
      choices:readChoices(stored.choices),engine:stored.engine==='deepseek'?'deepseek':'deerflow',polish:!!stored.polish};
  }catch{return initial}
}
export type Operation='preview'|'write'|'auto'|'settings';
export function prepare(form:FormState,home:HomeInfo,r?:RefVideo){
  const {story,idea,lesson,engine,speech,polish,visual,choices,seconds}=form;
  const prompt=(story?idea:lesson).trim();
  const voiceId=home.voices.find(v=>v.id===form.voice)?.id||home.voices[0]?.id;
  const ref=!story&&ready(r)?selectTraits(r,choices):undefined;
  const base={prompt,engine,speech,voiceId,seconds:story?20 as const:seconds,
    ...(story?{story:'noodle' as const,polish:false}:{polish,visual:ref?.style?undefined:ready(r)&&!form.visualChosen?'clean' as const:visual})};
  const brief:Brief={...base,reference:ref};
  const submission:Submission={...base,reference:ref&&r?{id:r.id,choices,revision:r.revision}:undefined};
  const latest=prompt&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(prompt)&&home.movies.find(m=>!m.draftId&&m.model===home.model&&sameSource(m.brief,brief));
  const candidate=latest&&latest.status==='failed'&&latest.resumeLocal?latest:undefined;
  return {brief,submission,candidate};
}
export type Composition=ReturnType<typeof prepare>;
type FormProps={value:FormState;patch:(s:Partial<FormState>)=>void;reference?:RefVideo;home:HomeInfo;prepared:Composition};

export function Composer({value,patch,reference,home,prepared,act,pick,operation,edit,inform}:FormProps&{
  act:Handlers;pick:()=>void;operation:(v:Operation)=>void;edit:(e:EditSession)=>void;inform:(s:string)=>void;
}){
  const [hover,setHover]=useState(false);
  const {story,idea,lesson,seconds,visual,choices}=value;
  const {brief,submission}=prepared;
  const prompt=story?idea:lesson;
  const {style,structure,count,adjusted}=planFor(brief);
  const ticket=storyTicket(idea);
  function changeOrder(old:string,next:string){
    const change=idea.includes(old)?idea.replaceAll(old,next):(idea.trimEnd()+' '+(old===ticket.soup?'点':'不加')+next).trim();
    if(change.length>500){inform('请缩短创作要求，再调整点餐选项。');return}
    patch({idea:change});
  }
  const selected=ready(reference);
  const waiting=!!reference&&!story&&!selected;
  const manual=!story&&!brief.reference?.style;
  const canStart=!!prompt.trim()&&!waiting&&!act.working;
  const voices=Object.fromEntries(home.voices.map(v=>[v.id,v.name]));
  const fallback=home.movies.find(v=>v.status==='succeeded');
  const describe={story:storyNames[structure],pace:count+' 镜 · '+(seconds/count).toFixed(1)+' 秒/镜',art:artNames[style]};
  function changeExample(){
    const next=examples[(examples.indexOf(lesson)+1)%examples.length];
    patch({lesson:next});
  }
  return <section className="studio" aria-label="制作教学短片"
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();setHover(true)}}}
    onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setHover(false)}}
    onDrop={e=>{e.preventDefault();setHover(false);const files=Array.from(e.dataTransfer.files);if(files.length)act.add(files)}}>
    {hover&&<div className="drag-mask"><Icon name="upload" size={26}/>松开添加参考视频</div>}
    <div className="compose">
      <div className="section-line"><h1>{story?'在面馆里讲记忆':'这次想讲什么？'}</h1>
        {story?<button className="link" onClick={()=>patch({story:false})}>返回知识解说</button>:
          <button type="button" className="link subtle" onClick={changeExample}><Icon name="refresh"/>{lesson?'换个示例':'填入示例'}</button>}</div>
      <div className="text-field"><textarea aria-label="视频创作要求" maxLength={500} rows={2} value={prompt}
        placeholder={story?'写下小狗的点餐要求和表演风格':'例如，为什么网页第二次打开会更快？'}
        onChange={e=>patch(story?{idea:e.target.value}:{lesson:e.target.value})}/>
        <span>{prompt.length} / 500</span></div>
      {story?<div className="order"><b>小狗的点餐要求</b>
        <div className="config">点<Select label="面条" entries={Object.fromEntries(soups.map(s=>[s,s]))} value={ticket.soup} change={v=>changeOrder(ticket.soup,v)}/>
          不加<Select label="忌口" entries={Object.fromEntries(ingredients.map(s=>[s,s]))} value={ticket.garnish} change={v=>changeOrder(ticket.garnish,v)}/></div>
        <p className="hint">20 秒固定短剧 · 6 镜 · 角色对话 · 本地配音</p></div>:
       selected?<fieldset className="targets"><legend>想参考哪些特点？</legend>
         <div className="toggles">{(Object.keys(traits) as (keyof Choice)[]).map(k=>
           <label className={'option'+(choices[k]?' checked':'')} key={k}><input type="checkbox" checked={choices[k]} aria-label={traits[k]}
             onChange={e=>patch({choices:{...choices,[k]:e.target.checked}})}/>
             <span className="opt-title"><span className="box">{choices[k]&&<Icon name="check" size={13}/>}</span>{traits[k]}</span>
             <small>{choices[k]?describe[k]:k==='pace'?'默认 '+count+' 镜':k==='art'?'手选 · '+artNames[style]:'独立讲解'}</small>
           </label>)}</div>
         {(adjusted||reference.origin!=='movie')&&<p className="hint">{adjusted&&<>已按 {seconds} 秒调整为 {count} 镜。 </>}{reference.origin!=='movie'&&<>采用相近的本机模板，人物和音色不跟随。可在「查看拆解」中校正。</>}</p>}
       </fieldset>:<fieldset className="targets art-options">
         <legend>{waiting?'参考片就绪后可勾选讲法、镜头节奏和画面风格':'先选画面风格，或添加参考视频'}</legend>
         <div>{(Object.keys(artNames) as Art[]).map(k=><button key={k} aria-pressed={visual===k} onClick={()=>patch({visual:k,visualChosen:true})} title={artNotes[k]}>
           <i className={'art-dot '+k}/>{artNames[k]}</button>)}</div>
         <p className="hint">{waiting?'暂时不使用这条参考片，可点击片名旁的 ×。':artNotes[visual]}</p>
       </fieldset>}
      <div className="bottom-line"><div className="config">
        {!story&&<Select label="影片时长" value={String(seconds)} entries={Object.fromEntries(durations.map(v=>[v,v+' 秒']))} change={v=>patch({seconds:+v as Seconds})} symbol="clock"/>}
        <Select label="配音音色" value={brief.voiceId||''} entries={home.voices.length?voices:{'':'未选音色'}} change={voice=>patch({voice})} symbol="mic"/>
        <button className="icon tune" title="音色、导演与短片类型" aria-label="制作设置" onClick={()=>operation('settings')}><Icon name="tune" size={18}/></button>
      </div>
      {story?<button className="primary create" onClick={()=>operation('auto')} disabled={!canStart}><Icon name="film"/>自动制作</button>:
        <button className="primary create" onClick={()=>edit({brief,submission})} disabled={!canStart}><Icon name="film"/>预览分镜 <Icon name="next"/></button>}
      </div>
      <div className="section-line quick-actions">
        {manual&&selected?<Select label="手动画面风格" value={style} entries={artNames} change={v=>patch({visual:v,visualChosen:true})}/>:<button className="link subtle" onClick={()=>patch({story:!story})}>{story?'知识解说':'面馆短剧 · 20 秒'}</button>}
        {!story&&<div className="tools"><button className="link" onClick={()=>operation('write')} disabled={!canStart}><Icon name="spark"/>AI 写分镜</button>
          <button className="link" onClick={()=>operation('auto')} disabled={!canStart||!brief.voiceId}>直接制作 <Icon name="next"/></button></div>}
      </div>
      {!home.voices.length&&<p className="hint">预览可先不选音色。制作前请去 <a className="link" href="/voices">音色库</a> 添加音色。</p>}
    </div>
    {story?<div className="ref-box noodle"><h2>面馆短剧</h2><div className="movie-area">
      <StageView shot={{...samplePlay.shots[0],stage:{...samplePlay.shots[0].stage!,...ticket}}} f={0} poster src="/pixel/noodle/rain.png"/>
      </div><div className="ref-name"><strong>小狗点餐，机器人记住偏好</strong><span className="hint">16:9 · 1080p</span></div></div>:
      <RefPanel reference={reference} fallback={fallback} working={act.working} add={()=>act.add()} pick={pick} detach={()=>patch({ref:undefined})}
        inspect={act.inspect} useMovie={id=>act.source(id,'movie')} retry={act.retry}/>}
  </section>
}

export function Options({value,patch,prepared,home,close}:FormProps&{close:()=>void}){
  const {brief}=prepared;
  return <Modal title="制作设置" size="medium" close={close} foot={<>
    <a href="/voices" className="link left">管理音色库</a><button className="primary" onClick={close}>完成</button></>}>
    <div className="settings">
      <label>短片类型<Select label="短片类型" entries={{lesson:'知识解说',story:'面馆短剧 · 20 秒'}} value={value.story?'story':'lesson'} change={v=>patch({story:v==='story'})}/></label>
      <label>分镜导演<Select label="分镜导演" entries={{deerflow:'DeerFlow + DeepSeek',deepseek:'直连 DeepSeek'}} value={value.engine} change={v=>patch({engine:v})}/></label>
      <label>本地配音<Select label="设置音色" entries={Object.fromEntries(home.voices.map(v=>[v.id,v.name]))} value={brief.voiceId||''} change={voice=>patch({voice})}/></label>
    </div>
    <LocalSpeechControls key={brief.voiceId} voiceId={brief.voiceId} value={value.speech} onChange={speech=>patch({speech})} sample={brief.prompt}/>
    <p className="helper">{value.engine==='deerflow'?'通过本机 DeerFlow 调用':'直连'} {home.model||'DeepSeek'}。写稿按量计费。本地预览、配音和渲染不调用导演模型。</p>
    {!home.configured&&<p className="error">导演密钥未配置，仍可预览和手动填写分镜。</p>}
  </Modal>
}

export function Order({home,prepared,operation,patch,value,close,created}:FormProps&{
  operation:'write'|'auto';close:()=>void;created:(d:Draft)=>void;
}){
  const {brief,submission,candidate}=prepared;
  const [reuse,setReuse]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const auto=operation==='auto',resume=auto&&reuse?candidate?.id:undefined;
  const plan=planFor(brief),ref=brief.reference;
  const calls=(resume?0:1)+(auto&&brief.polish?1:0);
  async function submit(){
    if(busy)return;
    setBusy(true);setError('');
    try{
      if(auto){
        const movie=await request<Movie>(resume?'/api/pixel/'+resume:'/api/pixel',resume?{polish:!!brief.polish}:submission);
        window.location.assign('/pixel/'+movie.id);
      }else created(await studio<Draft>('write',{brief:{...submission,polish:false}}));
    }catch(e){setError(problem(e));setBusy(false)}
  }
  return <Modal title={auto?'直接制作成片':'让 AI 编写分镜'} close={close} busy={busy} size="medium confirm" foot={<>
    <button className="outline" disabled={busy} onClick={close}>返回调整</button>
    <button className="primary" disabled={busy||(!home.configured&&!resume)||(auto&&!brief.voiceId)} onClick={submit}>{busy?'正在提交…':auto?resume?'继续制作':'开始制作':'确认写分镜'}</button>
  </>}>
    <strong>{brief.prompt}</strong>
    <p>{brief.seconds} 秒 · {brief.story?'面馆短剧':storyNames[plan.structure]+' · '+artNames[plan.style]} · 预计 {plan.count} 镜{auto?' · '+localModels[value.speech.provider]:''}</p>
    {ref&&<p>参考《{sourceName(ref)}》的{traitLabels(ref)}。仅采用勾选的特点，使用本机画面模板，不复制原片人物和音色。</p>}
    {auto&&candidate&&<label className="allow"><input type="checkbox" checked={reuse} onChange={e=>setReuse(e.target.checked)}/>复用上次保存的导演回复</label>}
    {auto&&!brief.story&&<label className="allow"><input type="checkbox" checked={value.polish} onChange={e=>patch({polish:e.target.checked})}/>讲稿超出时长时，允许导演再精简一次</label>}
    <p className="notice">{calls?<>将创作要求、分镜规则{ref?'和参考参数':''}{auto&&brief.polish?'及需要精简的草稿':''}发送给 {home.model||'DeepSeek'}。最多 {calls} 次模型请求，按量计费。</>:'使用已保存的分镜回复，不额外请求导演模型。'}
      {auto?'随后自动配音、剪辑并导出 MP4。':'写完后停在可编辑的分镜，确认后才开始配音和渲染。'}原片和音色保留在本机。</p>
    <Price model={home.model} brief={brief} first={!resume} edit={!!(auto&&brief.polish)}/>
    {!home.configured&&!resume&&<p className="error" role="alert">请先配置 DeepSeek 密钥，或使用创作台的「预览分镜」手动编写。</p>}
    {auto&&!brief.voiceId&&<p className="error">请先添加本地音色。</p>}
    {error&&<p className="error" role="alert">{error}</p>}
  </Modal>
}
