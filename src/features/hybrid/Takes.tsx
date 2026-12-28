'use client';
import {useRef} from 'react';
import {FPS,actions,places,sceneNames,props,moods,type Film} from '@/shared/pixel';
import {localDefaults,pending,sources,uploadLimit,type HybridJob,type LocalShot,type ShotEdit} from '@/shared/hybrid';
import {Picture} from './Layers';
import ui from './editor.module.css';

export function Status({job}:{job:HybridJob}){
  return <div className={job.status==='failed'?ui.failure:ui.hint}>
    {job.status==='running'&&<progress max="1" value={job.progress}/>}
    {pending(job)?job.status==='running'?(job.kind==='ltx'&&job.progress<.7?'等待免费生成…':'处理中 '+Math.round(job.progress*100)+'%'):job.message:
      job.status==='failed'?job.message:job.frames?((job.frames/FPS).toFixed(2)+' 秒 · '+job.width+'×'+job.height):job.message}
    {job.elapsedMs!==null&&<> · 耗时 {(job.elapsedMs/1000).toFixed(1)} 秒</>} · ¥0
  </div>;
}
const menus=[
  ['scene','场景模板',sceneNames],['place','布景',places],['action','动作',actions],['prop','道具',props],['mood','表情',moods]
] as const;
export type TakeForm={mode:'local'|'import'|'ltx';local:LocalShot;prompt:string;seed:number};
type Props={film:Film;index:number;edit:ShotEdit;update:(change:Partial<ShotEdit>)=>void;
  draft?:TakeForm;change:(v:TakeForm)=>void;
  jobs:HybridJob[];base:string;seek:(frame:number)=>void;busy:boolean;
  submit:(body:object|File)=>void;problem:(s:string)=>void};
export function Takes({film,index,edit,update,jobs,base,seek,busy,submit,problem,draft,change}:Props){
  const shot=film.shots[index];
  const settings=draft??{mode:'local',local:localDefaults(shot),prompt:'',seed:42630+index};
  const {mode,local,prompt,seed}=settings;
  const setLocal=(values:LocalShot)=>change({...settings,local:values});
  const setup=useRef<HTMLDivElement>(null);
  const list=useRef<HTMLDivElement>(null);
  const available=jobs.filter(j=>j.status==='succeeded').length;
  const selected=jobs.find(j=>j.id===edit.clipId);
  const blocked=busy||jobs.some(pending);
  function choose(j:HybridJob){
    update({clipId:j.id,layout:edit.layout==='original'?'replace':edit.layout,offset:0,span:undefined});
    seek(shot.from);
    setup.current?.scrollIntoView({block:'nearest'});
  }
  return <>
    <div ref={setup}>
      {!!jobs.length&&<button className={ui.jump} onClick={()=>list.current?.scrollIntoView({block:'start'})}>
        <b>{jobs.some(pending)?'正在制作…':selected?.name||'选择已有素材'}</b>
        <span>本镜素材 · {available} ↓</span>
      </button>}
      <Picture film={film} index={index} edit={edit} frames={selected?.frames} update={update} seek={seek}/>
    </div>
    <div className={ui.block}>
      <strong>为这一镜制作素材</strong>
      <div className={ui.source}>
        {(['local','import','ltx'] as const).map(k=><button key={k} aria-pressed={mode===k}
          onClick={()=>change({...settings,mode:k})}>{k==='import'?'导入视频':k==='ltx'?'免费文生视频':'本机动画'}</button>)}
      </div>
      {mode==='local'?<>
        <div className={ui.fields}>
          {menus.map(([key,label,choices])=><label key={key}>{label}<select value={local[key]}
            onChange={e=>setLocal({...local,[key]:e.target.value})}>
            {Object.entries(choices).map(([id,v])=><option key={id} value={id}>{v}</option>)}</select></label>)}
          <label>镜头标题<input maxLength={16} value={local.title} onChange={e=>setLocal({...local,title:e.target.value})}/></label>
          {(['left','right'] as const).map((k,i)=><label key={k}>{i?'第二短语':'第一短语'}
            <input maxLength={11} value={local[k]} onChange={e=>setLocal({...local,[k]:e.target.value})}/></label>)}
        </div>
        <small>用知帧像素模板在本机渲染，无需模型。动作和短语的展示由模板决定。</small>
        <button className={ui.primary} disabled={blocked} onClick={()=>submit({action:'local',shot:index,local})}>生成第 {index+1} 镜 · 本机</button>
      </>:mode==='import'?<>
        <label className={ui.file}>选择本机文件
          <input type="file" aria-label="导入本地视频" accept="video/mp4,video/webm,video/quicktime,.mov,.m4v,.mkv" disabled={blocked}
            onChange={e=>{
              const file=e.target.files?.[0];e.target.value='';
              if(file&&file.size>uploadLimit)problem('请选择不超过 200 MiB 的文件。');
              else if(file)submit(file);
            }}/>
        </label>
        <small>支持 MP4、MOV、M4V、WebM、MKV，最长 120 秒、最大 200 MiB。文件仅在本机转码，自动静音。</small>
      </>:<>
        <label>镜头提示词<textarea rows={4} maxLength={2000} value={prompt} onChange={e=>change({...settings,prompt:e.target.value})}
          placeholder="描述角色、动作、场景和镜头。数字和文字建议交给图层。"/></label>
        <label>随机种子<input type="number" value={seed} min={0} max={4294967295}
          onChange={e=>change({...settings,seed:Math.max(0,Math.min(4294967295,Math.trunc(Number(e.target.value))))})}/></label>
        <small>点击后将上面的文字和生成参数发到 Hugging Face 的 Lightricks 公开演示。请勿填写隐私信息。不发送影片或音频，不带账号密钥。最长 8.5 秒，额度不足即停止。</small>
        <button className={ui.primary} disabled={blocked||!prompt.trim()}
          onClick={()=>submit({action:'ltx',shot:index,prompt,seed,anonymousOnly:true})}>仅用匿名免费额度生成</button>
      </>}
    </div>
    <div className={ui.block}>
      <div ref={list} className={ui.row}><strong>本镜素材 · {available}</strong>
        {edit.clipId&&<button className={ui.link} onClick={()=>update({clipId:null,layout:'original',offset:0,span:undefined})}>移除替换</button>}
      </div>
      {!jobs.length&&<small>生成或导入后，先看片再应用。原动画始终保留。</small>}
      {jobs.map(j=><article className={ui.take} key={j.id} data-current={selected===j}>
        <div className={ui.row}><b title={j.name}>{j.name}</b>
          {j.status==='succeeded'&&<button className={ui.link} disabled={j===selected&&edit.layout!=='original'}
            onClick={()=>choose(j)}>{j===selected&&edit.layout!=='original'?'已应用':'应用到此镜'}</button>}</div>
        <small>{sources[j.kind]} · {new Date(j.createdAt).toLocaleString('zh-CN',{hour12:false})}</small>
        <Status job={j}/>
        {j.status==='succeeded'&&<details><summary>查看素材</summary>
          <video controls muted playsInline preload="none" src={base+'/'+j.id}/>
          <a className={ui.link} download href={base+'/'+j.id+'?download=1'}>下载静音素材</a></details>}
        {j.prompt&&<button className={ui.link} onClick={()=>{change({...settings,mode:'ltx',prompt:j.prompt!,seed:j.seed!});setup.current?.nextElementSibling?.scrollIntoView({block:'nearest'})}}>复用提示词和种子</button>}
        {j.local&&<button className={ui.link} onClick={()=>{change({...settings,mode:'local',local:j.local!});setup.current?.nextElementSibling?.scrollIntoView({block:'nearest'})}}>复用动画参数</button>}
      </article>)}
    </div>
  </>;
}
