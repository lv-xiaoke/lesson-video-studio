'use client';
import {LocalSpeechControls} from '../voices/LocalSpeechControls';
import {defaultSpeech,legacySpeech,localModels,type LocalSpeech} from '@/shared/local-speech';
import {useState,useEffect} from 'react';
import Link from 'next/link';
import {durations,clock,sameSource,groupTakes,type HomeInfo,type Engine,type Seconds,type Movie} from '@/shared/pixel';
import {storyIdea,storyTicket,ingredients,soups} from '@/shared/noodle';
import {StageView} from '@/video/pixel/noodle/StageView';
import {samplePlay} from '@/video/pixel/noodle/sample';
import {StudioArt} from './StudioArt';
import ui from './pixel.module.css';

export function QuickStudio(){
  const [home,setHome]=useState<HomeInfo>();
  const [issue,setIssue]=useState('');
  const [lesson,setLesson]=useState('');
  const [story,setStory]=useState(false);
  const [idea,setIdea]=useState(storyIdea);
  const prompt=story?idea:lesson,setPrompt=story?setIdea:setLesson;
  const ticket=storyTicket(idea);
  function changeOrder(old:string,next:string){
    const detail=old===ticket.soup?'点'+next:'不加'+next;
    const change=idea.includes(old)?idea.replaceAll(old,next):(idea.trimEnd()+' '+detail).trim();
    if(change.length>500){setError('请缩短创作要求，再调整点餐选项。');return}
    setIdea(change);setError('');
  }
  const [seconds,setSeconds]=useState<Seconds>(75);
  const [speech,setSpeech]=useState<LocalSpeech>(defaultSpeech);
  const [engine,setEngine]=useState<Engine>('deerflow');
  const [voice,setVoice]=useState('');
  const [reuse,setReuse]=useState(true);
  const [polish,setPolish]=useState(true);
  const [options,setOptions]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [showAll,setShowAll]=useState(false);
  useEffect(()=>{
    let active=true,timer:ReturnType<typeof setTimeout>;
    async function read(){
      try{
        const r=await fetch('/api/pixel',{cache:'no-store'});
        if(!r.ok)throw new Error();
        const data:HomeInfo=await r.json();
        if(!active)return;
        setHome(data);setIssue('');
        if(data.movies.some(m=>m.status==='running'||m.status==='queued'))timer=setTimeout(read,4000);
      }catch{if(active){setIssue('暂时无法连接本机制作服务，正在重连…');timer=setTimeout(read,5000)}}
    }
    void read();
    return ()=>{active=false;clearTimeout(timer)};
  },[]);
  const input={prompt:prompt.trim(),seconds:story?20:seconds,engine,speech,voiceId:voice||home?.voices[0]?.id,
    ...(story?{story:'noodle' as const,polish:false}:{polish})};
  const latest=prompt.trim()&&home?.movies.find(m=>m.model===home.model&&sameSource(m.brief,input));
  const candidate=latest&&latest.status==='failed'&&latest.resumeLocal?latest:undefined;
  const resume=reuse&&candidate?candidate.id:undefined;
  async function start(){
    if(busy||!prompt.trim())return;
    setBusy(true);setError('');
    try{
      const r=await fetch(resume?'/api/pixel/'+resume:'/api/pixel',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(resume?{polish:story?false:polish}:input)});
      const movie=await r.json();
      if(!r.ok)throw new Error(movie.error||'没有创建影片');
      window.location.assign('/pixel/'+movie.id);
    }catch(e){setError(e instanceof Error?e.message:'提交失败');setBusy(false)}
  }
  const available=home?.voices.some(v=>v.id===(voice||home?.voices[0]?.id));
  const movies=groupTakes(home?.movies||[]);
  return <>
    <section id="shorts" className={ui.hero} aria-label="像素短片制作">
      <form className={ui.compose} onSubmit={e=>{e.preventDefault();void start()}}>
        <div className={ui.formats} role="group" aria-label="短片类型">
          <button type="button" aria-pressed={!story} disabled={busy} onClick={()=>{setStory(false);setError('')}}>知识解说</button>
          <button type="button" aria-pressed={story} disabled={busy} onClick={()=>{setStory(true);setError('')}}>面馆短剧 · 20 秒</button>
        </div>
        <h1>{story?'在面馆里讲记忆':'一句话，做成短片'}</h1>
        <p className={ui.subtitle}>{story?'小狗点餐，机器人记住偏好。AI 为六个镜头安排台词和动作。':'写下想讲的知识点，知帧自动写稿、分镜、配音和剪辑。'}</p>
        <label className={ui.prompt}>
          <textarea aria-label="视频创作要求" rows={3} maxLength={500} required value={prompt} disabled={busy}
            placeholder={story?'写下小狗的点餐要求和表演风格':'例如，为什么天黑了，路灯就会自己亮？'}
            onChange={e=>setPrompt(e.target.value)} />
          <span>{prompt.length} / 500</span>
        </label>
        <div className={ui.settings}>
          {story?<div className={ui.ord}>
            <label>点<select aria-label="面条" value={ticket.soup} disabled={busy} onChange={e=>changeOrder(ticket.soup,e.target.value)}>
              {soups.map(s=><option key={s}>{s}</option>)}</select></label>
            <label>不加<select aria-label="忌口" value={ticket.garnish} disabled={busy} onChange={e=>changeOrder(ticket.garnish,e.target.value)}>
              {ingredients.map(s=><option key={s}>{s}</option>)}</select></label>
          </div>:<div role="group" aria-label="影片时长" className={ui.duration}>
            {durations.map(d=><button type="button" key={d} aria-pressed={seconds===d} disabled={busy} onClick={()=>setSeconds(d)}>{d} 秒</button>)}
          </div>}
          <button type="button" className={ui.tune} aria-expanded={options} onClick={()=>setOptions(o=>!o)}>
            <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M1 6h5m4 0h9M1 14h11m4 0h3"/><circle cx="8" cy="6" r="2"/><circle cx="14" cy="14" r="2"/>
            </svg> 音色与模型
          </button>
        </div>
        <div className={ui.advanced} hidden={!options}>
          <label>{story?'角色基础音色':'本地旁白'}<select value={voice||home?.voices[0]?.id||''} onChange={e=>setVoice(e.target.value)} disabled={busy}>
            {home?.voices.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
          </select></label>
          <label>分镜导演<select value={engine} onChange={e=>setEngine(e.target.value as Engine)} disabled={busy}>
            <option value="deerflow">DeerFlow + DeepSeek</option><option value="deepseek">直连 DeepSeek</option>
          </select></label>
          <LocalSpeechControls value={speech} onChange={setSpeech} disabled={busy} voiceId={input.voiceId} key={input.voiceId}/>
          <p>{engine==='deerflow'?'使用本机 Docker 中的 DeerFlow。':''}{story?'仅将创作要求和分镜规则':'仅将创作要求、分镜规则及需要精简的模型草稿'}发给 {home?.model||'DeepSeek'}。音色和素材保存在本机。</p>
        </div>
        {story?<div className={ui.orderInfo}>复用面馆布景和本地音色。新分镜调用 1 次导演模型。</div>:
        <label className={ui.permission}><input type="checkbox" checked={polish} disabled={busy}
          onChange={e=>setPolish(e.target.checked)}/> 需要时自动精简讲稿 <small>最多 {polish?2:1} 次模型请求</small></label>}
        {candidate&&<label className={ui.permission}><input type="checkbox" checked={reuse} disabled={busy}
          onChange={e=>setReuse(e.target.checked)}/> 复用上次保存的导演回复</label>}
        <div className={ui.send}>
          <button type="submit" className={ui.go} disabled={busy||!prompt.trim()||!available||!home?.configured}>
            <svg width="15" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M2 1l13 7L2 15Z"/></svg>
            {busy?'正在提交…':resume?'自动制作 · 复用初稿':'自动制作'}
          </button>
          <small>{localModels[speech.provider]} 本地配音 · DeepSeek 导演按量计费</small>
        </div>
        {home&&!home.configured&&<p role="alert" className="error">请在本机配置 DeepSeek 密钥后重启工作台。</p>}
        {home&&!available&&<p role="alert">请选择可用旁白，或先去 <Link href="/voices">音色库添加音色</Link>。</p>}
        {(issue||error)&&<p role="alert" className="error">{error||issue}</p>}
      </form>
      {story?<div className={ui.theatre} aria-label="面馆短剧封面预览">
        <div className={ui.curtain}>
          <StageView shot={{...samplePlay.shots[0],stage:{...samplePlay.shots[0].stage!,...ticket}}} f={0} poster src="/pixel/noodle/rain.png"/>
        </div>
        <div className={ui.reelInfo}>面馆短剧 <span>20 秒 · 16:9 · 1080p</span></div>
      </div>:<div className={ui.art}><StudioArt/></div>}
    </section>
    {movies.length>0&&<section className={ui.recent} aria-label="我的短片">
      <div className={ui.heading}><h2>我的短片 <small>{movies.length}</small></h2>
        {movies.length>3&&<button onClick={()=>setShowAll(v=>!v)}>{showAll?'收起':'查看全部'}</button>}</div>
      <div className={ui.cards}>{movies.slice(0,showAll?movies.length:3).map(g=><Preview key={g[0].id} movie={g[0]} count={g.length}/>)}</div>
    </section>}
  </>
}
function Preview({movie:m,count}:{movie:Movie;count:number}){
  const done=m.status==='succeeded',failed=m.status==='failed';
  return <Link href={'/pixel/'+m.id} className={ui.card}>
    <div className={ui.thumb}>
      {done?<img src={'/api/pixel/'+m.id+'/poster.png'} alt=""/>:<StudioArt/>}
      <span>{done?clock(m.brief.seconds):failed?'等待恢复':m.status==='queued'?'已排队':Math.floor(m.progress*100)+'%'}</span>
    </div>
    <div className={ui.cardbody}>
      <strong>{m.title}</strong>
      <div>{count>1&&<>{count} 个版本 · </>}{done?'成片已就绪':failed?'点击查看原因':'正在制作'} · {localModels[(m.brief.speech??legacySpeech).provider]} · {m.brief.seconds} 秒 · {new Date(m.createdAt).toLocaleDateString('zh-CN')}</div>
    </div>
  </Link>
}
