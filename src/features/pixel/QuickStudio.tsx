'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {ProjectList} from '../projects/ProjectList';
import type {HomeInfo} from '@/shared/pixel';
import {allTraits,type Library,type RefVideo,type Draft,type Removed} from '@/shared/reference';
import {ConfirmRemoval,Icon,Modal} from '../studio/ui';
import {fromSource,pending,problem,ready,request,studio,types,type Removal} from '../studio/api';
import {Composer,Order,Options,initial,storageKey,restoreForm,prepare,type FormState} from '../studio/Composer';
import {AddReference,InspectReference} from '../studio/References';
import {Shelf,Trash,type Handlers} from '../studio/Shelf';
import {Storyboard,type EditSession} from '../studio/Storyboard';
import '../studio/workbench.css';

const sections={home:'创作台',refs:'参考库',works:'我的作品',courses:'课程项目',trash:'回收站'};
type Page=keyof typeof sections;
type Panel={type:'add';files?:File[]}|{type:'pick';fromWorks?:boolean}|{type:'inspect';id:string}|
  {type:'draft';id:string}|{type:'board';session:EditSession}|{type:'write'|'auto'|'settings'};
type Feedback={text:string;undo?:Pick<Removed,'kind'|'id'>};
type Data={home:HomeInfo;library:Library};
const waiting=({home,library}:Data)=>[...home.movies,...library.references,...library.drafts].some(x=>pending(x.status));
export function QuickStudio(){
  const [data,setData]=useState<Data>(),[issue,setIssue]=useState('');
  const [form,setForm]=useState<FormState>(initial);
  const [page,setPage]=useState<Page>('home'),[startDraft,setStartDraft]=useState(false);
  const [panel,setPanel]=useState<Panel>(),[remove,setRemove]=useState<Removal>();
  const [toast,setToast]=useState<Feedback>(),[working,setWorking]=useState(false);
  const fetchKey=useRef(0),first=useRef(true);
  const patch=(v:Partial<FormState>)=>setForm(f=>({...f,...v}));
  function navigate(p:Page,draft=false){
    setPanel(undefined);setPage(p);setStartDraft(draft);
    const url=p==='home'?'/':'/?view='+p+(draft?'&tab=draft':'');
    if(window.location.pathname+window.location.search!==url)history.pushState(null,'',url);
    window.scrollTo({top:0,behavior:'instant'});
  }
  const locationChanged=useCallback((start=false)=>{
    const params=new URLSearchParams(window.location.search);
    const p=params.get('view')||'home';
    setPage(Object.hasOwn(sections,p)?p as Page:'home');setStartDraft(params.get('tab')==='draft');
    const ref=params.get('ref'),draft=params.get('draft');
    if(start)setForm(restoreForm());
    if(ref)setForm(f=>({...f,ref,story:false,choices:allTraits}));
    setPanel(draft?{type:'draft',id:draft}:undefined);
    if(params.get('removed'))setToast({text:'这一版已移入回收站',undo:{id:params.get('removed')!,kind:'movie'}});
    if(ref||draft||params.has('removed'))history.replaceState(null,'',p==='home'?'/':'/?view='+encodeURIComponent(p)+(params.get('tab')==='draft'?'&tab=draft':''));
  },[]);
  const refresh=useCallback(async()=>{
    const key=++fetchKey.current;
    try{
      const [home,library]=await Promise.all([request<HomeInfo>('/api/pixel'),request<Library>('/api/studio')]);
      if(key!==fetchKey.current)return;
      if(first.current){locationChanged(true);first.current=false}
      setIssue('');setData({home,library});
    }catch(e){if(key===fetchKey.current)setIssue(problem(e)+'，正在尝试重连…')}
  },[locationChanged]);
  useEffect(()=>{
    const back=()=>{locationChanged();void refresh()};
    const wake=()=>{void refresh()};
    wake();window.addEventListener('focus',wake);window.addEventListener('popstate',back);
    return ()=>{fetchKey.current++;window.removeEventListener('focus',wake);window.removeEventListener('popstate',back)};
  },[refresh,locationChanged]);
  useEffect(()=>{
    const handle=setInterval(()=>{if(!document.hidden)void refresh()},issue?4500:data&&waiting(data)?2200:30000);
    return ()=>clearInterval(handle);
  },[issue,data,refresh]);
  useEffect(()=>{
    if(data){try{sessionStorage.setItem(storageKey,JSON.stringify(form))}catch{}}
  },[form,data]);
  useEffect(()=>{
    if(!toast)return;
    const id=setTimeout(()=>setToast(undefined),toast.undo?10000:4500);
    return ()=>clearTimeout(id);
  },[toast]);
  const reference=data?.library.references.find(r=>r.id===form.ref);
  useEffect(()=>{
    if(form.ref&&data&&!reference)setForm(f=>({...f,ref:undefined}));
  },[reference,form.ref,data]);
  const close=()=>setPanel(undefined);
  function notify(text:string){setToast({text})}
  async function action(fn:()=>Promise<void>){
    if(working)return;
    setWorking(true);
    try{await fn();await refresh()}catch(e){notify(problem(e))}finally{setWorking(false)}
  }
  function updateRef(r:RefVideo){
    ++fetchKey.current;
    setData(v=>v&&({...v,library:{...v.library,references:[r,...v.library.references.filter(item=>item.id!==r.id)]}}));
  }
  function applyReference(r:RefVideo){
    updateRef(r);patch({story:false,ref:r.id,...(form.ref===r.id?{}:{choices:allTraits})});
    navigate('home');
    notify(ready(r)?'已选用《'+r.title+'》，可单独勾选参考项':'已加入参考库，正在本机分析');
  }
  function restore(r:Pick<Removed,'kind'|'id'>){
    void action(async()=>{await studio('restore',{id:r.id,kind:r.kind});notify(types[r.kind]+'已恢复')});
  }
  function saveDraft(d:Draft){
    ++fetchKey.current;
    setData(v=>v&&({...v,library:{...v.library,drafts:[d,...v.library.drafts.filter(x=>x.id!==d.id)]}}));
  }
  function open(d:Draft){setPanel({type:'draft',id:d.id});setToast(undefined)}
  const act:Handlers={
    remove:setRemove,use:applyReference,inspect:r=>setPanel({type:'inspect',id:r.id}),
    source:(id,kind)=>{close();void action(async()=>applyReference(await fromSource(id,kind)))},
    retry:id=>{void action(async()=>{const r=await studio<RefVideo>('retryReference',{id});updateRef(r);notify('已加入分析队列')})},
    open,restore,add:files=>setPanel({type:'add',files}),working,selection:form.ref
  };
  const {home,library}=data??{};
  const prepared=home&&prepare(form,home,reference);
  const common=home&&prepared&&{home,value:form,reference,patch,prepared};
  const draft=panel?.type==='draft'?library?.drafts.find(d=>d.id===panel.id):undefined;
  const inspect=panel?.type==='inspect'?library?.references.find(r=>r.id===panel.id):undefined;
  const editing=panel?.type==='board'?panel.session:draft?.board?{brief:draft.brief,draft}:undefined;
  return <div className="zzStudio">
    <header className="top"><div className="container top-inner">
      <button className="brand" aria-label="知帧创作台" onClick={()=>navigate('home')}><span><Icon name="film" size={22}/></span>知帧</button>
      <nav aria-label="工作台导航">{(Object.keys(sections) as Page[]).map(k=>
        <button key={k} aria-current={page===k?'page':undefined} onClick={()=>navigate(k)}>{sections[k]}</button>)}</nav>
      <a className="mode" href="/voices"><Icon name="mic" size={16}/>音色库</a>
    </div></header>
    <main className="container main">
      {issue&&<p className="error" role="alert">{issue} <button className="link" onClick={refresh}>重试</button></p>}
      {page==='courses'?<ProjectList/>:!data||!common?<div className="empty" role="status">正在读取本机工作台…</div>:page==='trash'?<Trash removed={data.library.removed} act={act}/>:<>
        {page==='home'&&<Composer {...common} act={act} pick={()=>setPanel({type:'pick'})}
          operation={type=>{if(type!=='preview')setPanel({type})}} edit={session=>setPanel({type:'board',session})} inform={notify}/>}
        <Shelf {...data} key={page+startDraft} act={act} page={page} startDraft={startDraft} go={navigate} close={close}/>
      </>}
    </main>
    <footer className="foot container"><span>知帧 · 教学视频工作台</span><span><Icon name="lock" size={15}/>参考视频在本机分析 · AI 写稿按量计费</span></footer>
    {common&&data&&<>
      {panel?.type==='add'&&<AddReference files={panel.files} onlySave={page==='refs'} close={()=>{close();void refresh()}} done={(rows,apply)=>{
        if(apply)applyReference(rows[0]);else{
          rows.forEach(updateRef);navigate('refs');notify('已加入参考库，共 '+rows.length+' 条');
        }
        void refresh();
      }} works={()=>setPanel({type:'pick',fromWorks:true})}/>}
      {panel?.type==='pick'&&<Shelf {...data} act={act} page="pick" fromWorks={panel.fromWorks} close={close} go={navigate}/>}
      {panel?.type==='inspect'&&(ready(inspect)?<InspectReference r={inspect} close={close} remove={setRemove} retry={()=>{close();act.retry(inspect.id)}}
        save={(r,use)=>{if(use)applyReference(r);else{updateRef(r);close();if(r.revision!==inspect.revision)notify('参考片已更新')}}}/>:
        <Modal title="参考片暂不可用" close={close}>请返回参考库检查状态。</Modal>)}
      {panel?.type==='settings'&&<Options {...common} close={close}/>}
      {(panel?.type==='auto'||panel?.type==='write')&&<Order {...common} operation={panel.type} close={close}
        created={d=>{saveDraft(d);open(d)}}/>}
      {editing?<Storyboard key={editing.draft?.id||'local'} home={data.home} session={editing} close={close} saved={saveDraft} write={()=>setPanel({type:'write'})}/>:
       panel?.type==='draft'&&<Modal title={draft?.status==='failed'?'写稿未完成':draft?'AI 正在写分镜':'未找到分镜'} close={close}
         foot={<button className="outline" onClick={()=>{close();if(draft&&pending(draft.status))navigate('works',true)}}>{draft&&pending(draft.status)?'在分镜草稿中查看':'关闭'}</button>}>
         <div className="loadbox" role="status"><b>{draft?.title}</b><span>{draft?.message||'这条分镜可能已移入回收站。'}</span>
           {draft&&pending(draft.status)&&<progress/>}{draft?.usage&&<small>{draft.usage.promptTokens+draft.usage.completionTokens} tokens</small>}
         </div>
         {draft&&<p className="helper">{draft.status==='failed'?'没有自动重试。请先检查提示和这次的模型用量。':'关闭窗口后会在本机继续处理。写完后等你确认，不会自动开始配音。'}</p>}
       </Modal>}
    </>}
    {remove&&<ConfirmRemoval item={remove} cancel={()=>setRemove(undefined)} done={item=>{
      setRemove(undefined);close();if(item.kind==='reference'&&item.id===form.ref)patch({ref:undefined});
      setToast({text:types[item.kind]+'已移入回收站',undo:item});void refresh();
    }}/>}
    {toast&&<div className="toast" role="status"><span>{toast.text}</span>
      {toast.undo&&<button disabled={working} onClick={()=>restore(toast.undo!)}>撤销</button>}
      <button aria-label="关闭提示" onClick={()=>setToast(undefined)}><Icon name="close" size={15}/></button></div>}
  </div>
}
