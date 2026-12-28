'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {PlayerRef} from '@remotion/player';
import {FPS,type Film} from '@/shared/pixel';
import {layouts,originalEdits,pending,shownTime,type HybridJob,type HybridState,type HybridVersion,type ShotEdit} from '@/shared/hybrid';
import {SyncPreview} from './SyncPreview';
import {Takes,Status,type TakeForm} from './Takes';
import {Layers} from './Layers';
import ui from './editor.module.css';

async function request<T>(url:string,body?:object|File):Promise<T>{
  const binary=body instanceof File;
  const res=await fetch(url,body?{method:'POST',body:binary?body:JSON.stringify(body),
    headers:{'Content-Type':binary?'application/octet-stream':'application/json'}}:{cache:'no-store'});
  const data=await res.json().catch(()=>{throw new Error('工作台响应异常，请检查本机服务')});
  if(!res.ok)throw new Error(data.error||'工作台暂时不可用');
  return data;
}
const error=(e:unknown)=>e instanceof Error?e.message:'未能完成操作';
const tabs=['画面素材','图层编辑','版本与导出'];
function Timeline({film,index,edits,seek}:{film:Film;index:number;edits:ShotEdit[];seek:(f:number)=>void}){
  const track=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const parent=track.current;
    const el=parent?.children[index] as HTMLButtonElement;
    if(!el||!parent)return;
    if(el.offsetLeft<parent.scrollLeft||el.offsetLeft+el.offsetWidth>parent.scrollLeft+parent.clientWidth)
      parent.scrollLeft=el.offsetLeft-parent.clientWidth*.3;
  },[index]);
  return <div ref={track} className={ui.track} aria-label="分镜时间轴">
    {film.shots.map((shot,i)=><button key={i} aria-pressed={index===i} onClick={()=>seek(shot.from)}>
      <span><b>{String(i+1).padStart(2,'0')}</b>{shownTime(shot.from)}</span>
      <strong title={shot.title}>{shot.title}</strong>
      <small>{layouts[edits[i].layout]} · {(shot.frames/FPS).toFixed(2)} 秒</small>
    </button>)}
  </div>;
}

export function HybridEditor({id}:{id:string}){
  const base='/api/pixel/'+encodeURIComponent(id)+'/hybrid';
  const [initial,setInitial]=useState<HybridState>();
  const [problem,setProblem]=useState('');
  useEffect(()=>{
    let open=true;
    request<HybridState>(base).then(data=>{if(open)setInitial(data)}).catch(e=>{if(open)setProblem(error(e))});
    return ()=>{open=false};
  },[base]);
  if(!initial)return <main className="loading-page"><a href="/">← 返回知帧</a>
    <p role="status">{problem||'正在读取原片时间轴…'}</p></main>;
  return <Editor initial={initial} base={base} back={'/pixel/'+encodeURIComponent(id)}/>;
}

function Editor({initial,base,back}:{initial:HybridState;base:string;back:string}){
  const film=initial.film;
  const original=useMemo(()=>originalEdits(film),[film]);
  const [versions,setVersions]=useState(initial.versions);
  const [jobs,setJobs]=useState(initial.jobs);
  const [loaded,setLoaded]=useState<HybridVersion|undefined>(initial.versions[0]);
  const [edits,setEdits]=useState(loaded?.edits??original);
  const [tab,setTab]=useState(0);
  const [frame,setFrame]=useState(0);
  const [showCurrent,setShowCurrent]=useState(0);
  const [busy,setBusy]=useState(false);
  const [problem,setProblem]=useState('');
  const [notice,setNotice]=useState('');
  const [title,setTitle]=useState('');
  const [forms,setForms]=useState<Record<number,TakeForm>>({});
  const player=useRef<PlayerRef>(null);
  const active=jobs.some(pending);
  const index=Math.max(0,film.shots.findLastIndex(s=>frame>=s.from));
  const shot=film.shots[index],edit=edits[index];
  const takes=jobs.filter(j=>j.shot===index);
  const exports=jobs.filter(j=>j.kind==='export');
  const dirty=useMemo(()=>JSON.stringify(edits)!==JSON.stringify(loaded?.edits??original),[edits,loaded,original]);
  const clips=useMemo(()=>Object.fromEntries(jobs.filter(j=>j.kind!=='export'&&j.status==='succeeded')
    .map(j=>[j.id,{src:base+'/'+j.id,frames:j.frames!}])),[jobs,base]);

  useEffect(()=>{
    if(!dirty)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  useEffect(()=>{
    if(!active||busy)return;
    let open=true,timer:ReturnType<typeof setTimeout>;
    async function poll(){
      try{
        const state=await request<HybridState>(base);
        if(!open)return;
        const done=state.jobs.find(j=>!pending(j)&&jobs.some(old=>old.id===j.id&&pending(old)));
        if(done){
          setNotice(done.status==='failed'?done.message:done.shot===null?'混合版已经导出，可在「版本与导出」下载。':
            '第 '+(done.shot+1)+' 镜素材已就绪，请在「本镜素材」查看并应用。');
        }
        setJobs(state.jobs);setVersions(state.versions);
      }catch{
        if(open){setNotice('本机连接中断，正在重新读取任务…');timer=setTimeout(poll,3000)}
      }
    }
    timer=setTimeout(poll,1200);
    return ()=>{open=false;clearTimeout(timer)};
  },[base,active,jobs,busy]);

  function seek(next:number){
    const f=Math.max(0,Math.min(film.frames-1,next));
    player.current?.pause();player.current?.seekTo(f);setFrame(f);
  }
  function update(changes:Partial<ShotEdit>,reset=false){
    player.current?.pause();
    setEdits(prev=>prev.map((s,i)=>i===index?(reset?original[i]:{...s,...changes}):s));
    setShowCurrent(v=>v+1);setProblem('');setNotice('');
  }
  function load(v?:HybridVersion){
    if(dirty&&!window.confirm('放弃尚未保存的调整并载入所选版本？'))return;
    player.current?.pause();setEdits(v?.edits??original);setLoaded(v);setShowCurrent(n=>n+1);
    setProblem('');setNotice(v?'已载入「'+v.name+'」，可继续编辑。':'已切回原动画。');
  }
  async function run(fn:()=>Promise<void>){
    if(busy)return;
    setBusy(true);setProblem('');setNotice('');
    try{await fn()}catch(e){setProblem(error(e))}finally{setBusy(false)}
  }
  function submit(body:object|File){
    void run(async()=>{
      const url=body instanceof File?base+'?'+new URLSearchParams({name:body.name,shot:String(index)}):base;
      const job=await request<HybridJob>(url,body);
      setJobs(old=>[job,...old]);setNotice('第 '+(index+1)+' 镜已排队。完成后可在本镜素材中选用。');
    });
  }
  const nextTitle='混合版 '+(versions.length+1);
  function save(exporting:boolean){
    player.current?.pause();
    void run(async()=>{
      let v=loaded;
      if(!exporting||dirty||!v||title.trim()){
        const saved=await request<HybridVersion>(base,{action:'save',edits,name:title.trim()||nextTitle});
        v=saved;
        setVersions(old=>[saved,...old]);setLoaded(saved);setTitle(prev=>prev===title?'':prev);
        setEdits(prev=>prev===edits?saved.edits:prev);
        setNotice('已保存「'+v.name+'」。');
      }
      if(exporting){
        setTab(2);
        const job=await request<HybridJob>(base,{action:'export',versionId:v.id});
        setJobs(old=>[job,...old]);setNotice('正在本机导出「'+v.name+'」，可继续编辑。');
      }
    });
  }

  return <div className={ui.editor}>
    <header className={ui.header}>
      <div className={ui.top}>
        <a className={ui.brand} href={back}>‹ 知帧</a>
        <div className={ui.heading}><small>混合制作　/　{loaded?.name||'原片'} {dirty&&' · 未保存'}</small>
          <h1 title={film.title}>{film.title}</h1></div>
        <div className={ui.actions}>
          <input aria-label="新版本名称" maxLength={36} value={title} placeholder={nextTitle} onChange={e=>setTitle(e.target.value)}/>
          <button disabled={busy} onClick={()=>save(false)}>保存版本</button>
          <button className={ui.primary} disabled={busy||(!dirty&&!title.trim()&&!!loaded&&exports.some(j=>j.versionId===loaded.id&&pending(j)))}
            onClick={()=>save(true)}>导出 MP4</button>
        </div>
      </div>
    </header>
    <main className={ui.main}>
      <section className={ui.left}>
        <div className={ui.card}>
          <SyncPreview film={film} edits={edits} clips={clips} versions={versions} original={'/api'+back+'/film.mp4'}
            playerRef={player} onFrame={setFrame} showCurrent={showCurrent}/>
          <div className={ui.transport}>
            <div><button aria-label="上一帧" onClick={()=>seek(frame-1)} disabled={frame===0}>‹</button>
              <b>{shownTime(frame)}</b><span> / {shownTime(film.frames)}</span>
              <button aria-label="下一帧" onClick={()=>seek(frame+1)} disabled={frame>=film.frames-1}>›</button></div>
            <span>1080p　·　30 fps　·　共用原声</span>
          </div>
        </div>
        <section className={ui.timeline}>
          <div className={ui.row}><h2>分镜时间轴</h2><span>{film.shots.length} 镜　·　已替换 {edits.filter(e=>e.layout!=='original').length} 镜</span></div>
          <Timeline film={film} edits={edits} index={index} seek={seek}/>
          <div className={ui.narration}><b>旁白</b><span>{shot.lines.join('')}</span></div>
        </section>
        <div className={ui.foot}>导出使用 C 当前的剪法，切换预览不会改变导出内容。</div>
      </section>
      <aside className={ui.side} onFocusCapture={e=>{if(e.target.matches('input,textarea,select'))player.current?.pause()}}>
        <nav className={ui.tabs}>{tabs.map((t,i)=><button key={t} aria-pressed={tab===i}
          onClick={()=>setTab(i)}>{t}{i===2&&exports.some(pending)&&' ·'}</button>)}</nav>
        {(problem||notice)&&<div className={problem?ui.problem:ui.notice} role={problem?'alert':'status'}>
          {problem||notice}<button aria-label="关闭提示" onClick={()=>{setProblem('');setNotice('')}}>×</button></div>}
        <div className={ui.scroll} key={tab===2?'versions':tab+'-'+index}>
          {tab!==2&&<div className={ui.scene}>
            <div className={ui.row}><small>第 {index+1} 镜　/　{(shot.frames/FPS).toFixed(2)} 秒</small>
              <button className={ui.link} disabled={JSON.stringify(edit)===JSON.stringify(original[index])}
                onClick={()=>update({},true)}>还原本镜</button></div>
            <h2>{shot.title}</h2>
          </div>}
          {tab===0&&<Takes {...{film,index,edit,update,base,seek,busy,submit}} jobs={takes} problem={setProblem}
            draft={forms[index]} change={form=>setForms(old=>({...old,[index]:form}))}/>}
          {tab===1&&<Layers {...{film,index,edit,update,seek,frame}}/>}
          {tab===2&&<>
            <div className={ui.block}>
              <div className={ui.row}><strong>本机导出</strong><small>新增调用费 ¥0</small></div>
              {!exports.length&&<small>点右上角「导出 MP4」，将当前剪法保存为独立版本并导出，原片保持不变。</small>}
              {exports.map(j=><article key={j.id} className={ui.take}>
                <div className={ui.row}><b>{j.name}</b>
                  {j.status==='succeeded'&&<a className={ui.link} href={base+'/'+j.id+'?download=1'} download>下载 MP4</a>}</div>
                <Status job={j}/>
                {j.status==='succeeded'&&<a href={base+'/'+j.id} target="_blank" rel="noopener" className={ui.link}>单独播放 ↗</a>}
              </article>)}
            </div>
            <div className={ui.block}>
              <div className={ui.row}><strong>已存版本 · {versions.length}</strong>
                <button className={ui.link} disabled={busy} onClick={()=>load()}>从原片开始</button></div>
              <small>载入后可继续编辑，保存时另存新版本。只想比较时，在预览区选择已存版本即可。</small>
              {versions.map(v=><article className={ui.take} data-current={loaded?.id===v.id} key={v.id}>
                <div className={ui.row}><b>{v.name}</b><button disabled={busy||(!dirty&&loaded?.id===v.id)} className={ui.link}
                  onClick={()=>load(v)}>{!dirty&&loaded?.id===v.id?'已载入':'载入编辑'}</button></div>
                <small>{new Date(v.createdAt).toLocaleString('zh-CN',{hour12:false})} · 替换 {v.edits.filter(e=>e.layout!=='original').length} 镜</small>
              </article>)}
            </div>
          </>}
        </div>
      </aside>
    </main>
  </div>;
}
