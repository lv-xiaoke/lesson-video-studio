'use client';
import {useState,type ReactNode} from 'react';
import {clock,groupTakes,type HomeInfo,type Movie} from '@/shared/pixel';
import {sourceName,refPath,planFor,storyNames,artNames,type ReadyReference,type Library,type RefVideo,type Draft,type Exported,type Removed} from '@/shared/reference';
import {dateText,mediaPath,pending,poster,ready,types,type Removal} from './api';
import {Icon,Modal,Select,Search,DeleteButton,Video} from './ui';
import {DropArea,origins,refRemoval} from './References';
import {StudioArt} from '../pixel/StudioArt';
import {StoryFrame} from '@/video/pixel/scenes';
import {previewFilm} from '@/shared/storyboard';

export type Handlers={
  remove:(item:Removal)=>void;use:(r:ReadyReference)=>void;inspect:(r:ReadyReference)=>void;
  retry:(id:string)=>void;source:(id:string,kind:'movie'|'export')=>void;
  open:(d:Draft)=>void;restore:(r:Removed)=>void;add:(files?:File[])=>void;
  working:boolean;selection?:string;
};
type Data={library:Library;home:HomeInfo;act:Handlers};
const timeOf=(s:string)=>new Date(s).toLocaleTimeString('zh-CN',{hour12:false});
const matches=(text:string,q:string)=>text.toLowerCase().includes(q.trim().toLowerCase());
function Card({title,label,duration,children,open,art,info,selected=false,link}:{title:string;label?:string;duration?:string;children:ReactNode;open?:()=>void;art:ReactNode;info:string;selected?:boolean;link?:string}){
  const media=<>{art}{label&&<span className="cover-label">{label}</span>}
    {duration&&<span className="duration">{duration}</span>}
    {open&&<span className="hover-play"><Icon name="play" size={18}/></span>}</>;
  return <article className={'card'+(selected?' selected':'')}>
    {link?<a className="cover" aria-label={'打开'+title} href={link}>{media}</a>:<button type="button" disabled={!open} className="cover" onClick={open} aria-label={'打开'+title}>{media}</button>}
    <div className="card-info">
      {link?<a title={title} href={link} className="card-title">{title}</a>:<button className="card-title" title={title} onClick={open} disabled={!open}>{title}</button>}
      <p title={info}>{info}</p><div className="card-actions">{children}</div>
    </div>
  </article>
}
function RefCard({r,act,picker=false}:{r:RefVideo;act:Handlers;picker?:boolean}){
  const selected=r.id===act.selection;
  const failed=r.status==='failed';
  return <Card title={sourceName(r)} selected={selected} label={selected?'当前参考':r.customized?'已校正':origins[r.origin]}
    duration={ready(r)?clock(r.profile.seconds):undefined} art={ready(r)?<img src={refPath(r.id,'poster')} alt="" loading="lazy"/>:
      <div className="blank-draft"><Icon name="film" size={26}/><strong>{failed?'分析失败':r.status==='queued'?'已排队':'分析中 '+Math.floor(r.progress*100)+'%'}</strong></div>}
    open={ready(r)?()=>act.inspect(r):undefined}
    info={ready(r)?[storyNames[r.profile.structure],artNames[r.profile.style],r.profile.starts.length+' 段'].join(' · '):r.message}>
    {ready(r)?<button className="link" onClick={()=>act.use(r)}><Icon name="use"/>{selected?'回到创作台':'用作参考'}</button>:
     failed?<button className="link" onClick={()=>act.retry(r.id)} disabled={act.working}><Icon name="refresh"/>重新分析</button>:<span className="hint">分析后可使用</span>}
    {picker?<button className="link subtle" disabled={!ready(r)} onClick={()=>ready(r)&&act.inspect(r)}>查看拆解</button>:
    <DeleteButton item={refRemoval(r)} disabled={act.working||pending(r.status)} remove={act.remove}/>}
  </Card>
}
function MovieCard({group,act,picker=false}:{group:Movie[];act:Handlers;picker?:boolean}){
  const [id,setId]=useState('');
  const m=group.find(v=>v.id===id)??group[0];
  const done=m.status==='succeeded',failed=m.status==='failed',version=m.version||1;
  const meta=m.brief.story?'面馆短剧':artNames[planFor(m.brief).style];
  const status=done?'':failed?'等待处理':m.status==='queued'?'已排队':Math.floor(m.progress*100)+'%';
  const route='/pixel/'+m.id;
  return <Card title={m.title} label={status||undefined}
    info={meta+' · 第 '+version+' 版'+(group.length>1?' · 共 '+group.length+' 版':' · '+dateText(m.createdAt))}
    link={route} duration={clock(m.brief.seconds)} art={done?<img src={poster(m.id)} alt="" loading="lazy"/>:<StudioArt/>}>
    {done?<button disabled={act.working} className="link" onClick={()=>act.source(m.id,'movie')}><Icon name="use"/>用作参考</button>:
      <a className="link" href={route}>{failed?'查看原因':'查看进度'}</a>}
    {done&&!picker&&<a className="link" href={route+'/hybrid'}>混合制作</a>}
    {group.length>1&&<select className="take-select" aria-label={m.title+' 版本'} value={m.id} onChange={e=>setId(e.target.value)}>
      {group.map(v=><option key={v.id} value={v.id}>第 {v.version} 版{v.status==='succeeded'?'':' · '+(v.status==='failed'?'已暂停':'制作中')}</option>)}
    </select>}
    {!picker&&<DeleteButton item={{kind:'movie',title:m.title,id:m.id,version,others:group.length-1,createdAt:m.createdAt,poster:done?poster(m.id):undefined,seconds:m.brief.seconds}} disabled={pending(m.status)||act.working} remove={act.remove}/>}
  </Card>
}
function DraftCard({d,act}:{d:Draft;act:Handlers}){
  const film=d.board?previewFilm(d.board,d.brief):undefined;
  const done=d.status==='ready'&&film,failed=d.status==='failed';
  const info=done?artNames[planFor(d.brief).style]+' · '+film.shots.length+' 镜 · '+dateText(d.updatedAt):d.message;
  return <Card title={d.title} info={info} duration={clock(d.brief.seconds)} label={done?'分镜草稿':failed?'写稿暂停':'写稿中'}
    open={()=>act.open(d)} art={done?<div className="draft-still"><StoryFrame film={film} index={0} frame={{shot:film.shots[0],f:30,g:30}}/></div>:
    <div className="blank-draft"><Icon name="file" size={24}/><strong>{d.title}</strong></div>}>
      <button className="link" onClick={()=>act.open(d)}><Icon name="edit"/>{done?'继续编辑':failed?'查看原因':'查看进度'}</button>
      <DeleteButton item={{kind:'draft',title:d.title,id:d.id,createdAt:d.updatedAt,seconds:d.brief.seconds}} disabled={pending(d.status)||act.working} remove={act.remove}/>
  </Card>
}
function CourseCard({v,act,picker=false}:{v:Exported;act:Handlers;picker?:boolean}){
  const [watch,setWatch]=useState(false);
  const src=mediaPath(v.id,'export');
  return <><Card title={v.title} label="课程成片" info={'课程版本 '+v.version+' · '+dateText(v.createdAt)+' '+timeOf(v.createdAt)} duration={clock(v.seconds)}
    open={()=>setWatch(true)} art={<video muted preload="metadata" playsInline src={src+'#t=0.1'}/>}>
    <button className="link" onClick={()=>act.source(v.id,'export')} disabled={act.working}><Icon name="use"/>用作参考</button>
    {!picker&&<DeleteButton item={{kind:'export',id:v.id,title:v.title,version:v.version,createdAt:v.createdAt,seconds:v.seconds}} remove={act.remove} disabled={act.working}/>}
  </Card>
  {watch&&<Modal size="large" title={v.title} close={()=>setWatch(false)} foot={<>
    <a className="link left" href={'/projects/'+v.projectId}>打开课程项目</a>
    <a className="outline" href={'/api/exports/'+v.id+'/download'} download>下载成片</a>
    <button className="primary" disabled={act.working} onClick={()=>{setWatch(false);act.source(v.id,'export')}}>用作参考</button></>}>
    <Video title={v.title} src={src} seconds={v.seconds}/></Modal>}</>
}

const sections={movie:'短片',draft:'分镜草稿',export:'课程成片'};
export function Shelf({page,home,library,act,close,go,startDraft=false,fromWorks=false}:{page:'home'|'refs'|'works'|'pick';close:()=>void;go:(p:'refs'|'works'|'home',draft?:boolean)=>void;startDraft?:boolean;fromWorks?:boolean}&Data){
  const [key,setKey]=useState<string>(fromWorks?'movie':startDraft?'draft':page==='refs'||page==='pick'?'reference':'movie');
  const [q,setQuery]=useState('');
  const [filter,setFilter]=useState('');
  const pick=page==='pick',short=page==='home',refs=key==='reference';
  const items=library.references.filter(r=>matches(r.title,q)&&(!filter||r.profile?.style===filter||r.status===filter));
  const drafts=library.drafts.filter(d=>matches(d.title+' '+d.brief.prompt,q));
  const movies=groupTakes(home.movies.filter(m=>!pick||m.status==='succeeded')).filter(g=>g.some(m=>matches(m.title+' '+m.brief.prompt,q)));
  const courses=library.exports.filter(v=>matches(v.title,q));
  const cards=refs?items.map(r=><RefCard key={r.id} r={r} act={act} picker={pick}/>):
    key==='draft'?drafts.map(d=><DraftCard key={d.id} d={d} act={act}/>):
    key==='export'?courses.map(v=><CourseCard key={v.id} v={v} act={act} picker={pick}/>):
    movies.map(g=><MovieCard key={g[0].id} group={g} act={act} picker={pick}/>);
  const tabs:Record<string,string>=pick?{reference:'参考库',movie:'我的短片',export:'课程成片'}:
    short?{movie:'最近作品',reference:'常用参考',draft:'分镜草稿'}:sections;
  const nav=<div className={short?'switches':'tabs'}>{Object.entries(tabs).map(([name,title])=>
    <button key={name} aria-pressed={key===name} onClick={()=>{setKey(name);setQuery('');setFilter('')}}>{title}
      {name==='draft'&&library.drafts.length>0&&<span className="tab-count">{library.drafts.length}</span>}</button>)}</div>;
  const body=<>{short?<div className="recents">{nav}<button className="link" onClick={()=>go(refs?'refs':'works',key==='draft')}>查看全部 <Icon name="next"/></button></div>:
    <div className={'filters'+(pick?' picker-top':'')}>{page==='refs'?<Select label="筛选参考片" value={filter} entries={{'':'全部风格',...artNames,failed:'分析失败'}} change={setFilter}/>:nav}
      <Search label={refs?'搜索参考视频':'搜索作品'} value={q} change={setQuery}/></div>}
    {cards.length>0?<div className={'cards'+(pick?' picker-grid':'')}>{short?cards.slice(0,4):cards}</div>:
      <div className="empty"><b>{q||filter?'没有找到匹配的内容':refs?'还没有参考视频':key==='draft'?'还没有保存分镜':key==='export'?'这里会显示课程项目导出的成片':'这里会显示你的短片'}</b>
        {q||filter?<button className="link" onClick={()=>{setFilter('');setQuery('')}}>清除筛选</button>:
        refs?<button className="add" onClick={()=>act.add()}><Icon name="plus"/>添加参考视频</button>:
        !short&&!pick&&<button className="link" onClick={()=>go('home')}>去创作台 <Icon name="next"/></button>}
      </div>}
  </>;
  if(pick)return <Modal title="选择参考视频" size="large" close={close} foot={<>
    <span className="hint left">可将已完成的短片或课程视频加入参考库。</span><button className="add" onClick={()=>act.add()}><Icon name="plus"/>添加参考视频</button>
  </>}>{body}</Modal>;
  if(short)return <section aria-label="最近创作">{body}</section>;
  return <section>
    <div className="page-title"><div><h1>{refs?'参考库':'我的作品'} <span>{refs?library.references.length:home.movies.length+library.drafts.length+library.exports.length}</span></h1>
      <p>{refs?'点开封面查看讲法、镜头节奏和画风，也可以自己校正。':'查看分镜草稿、短片的各个版本，以及已经导出的课程视频。'}</p></div>
      <button className="primary" onClick={()=>refs?act.add():go('home')}><Icon name="plus"/>{refs?'添加参考视频':'新建短片'}</button></div>
    {refs&&<DropArea choose={act.add} small/>}{body}
  </section>
}

export function Trash({removed,act}:{removed:Removed[];act:Handlers}){
  const [q,setQ]=useState('');
  const items=removed.filter(v=>matches(v.title,q));
  return <section><div className="page-title"><div><h1>回收站 <span>{removed.length}</span></h1><p>随时恢复到原来的位置。移入回收站后仍保留本机文件。</p></div>
    <Search label="搜索已删除的内容" value={q} change={setQ}/></div>
    {items.length?<div className="trash-list">{items.map(v=><article key={v.kind+v.id}>
      <Icon name={v.kind==='draft'?'file':'film'} size={24}/><div><strong>{v.title}</strong>
      <p>{types[v.kind]}{v.version?' · 第 '+v.version+' 版':''}{v.seconds?' · '+clock(v.seconds):''} · {dateText(v.deletedAt)} {timeOf(v.deletedAt)} 移入</p></div>
      <button className="outline" disabled={act.working} onClick={()=>act.restore(v)}><Icon name="restore"/>恢复</button>
    </article>)}</div>:<div className="empty"><b>{q?'没有找到匹配的内容':'回收站是空的'}</b></div>}</section>
}
