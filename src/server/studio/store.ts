import {randomUUID} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import {ConflictError,NotFoundError,type ProjectStore} from '../db/store.ts';
import {PixelStore} from '../pixel/store.ts';
import {readBoard,readBrief,type Board,type Brief,type Receipt} from '../../shared/pixel.ts';
import {readSpeech} from '../../shared/local-speech.ts';
import {objectOf,readArt,readStory,readAccent,refTitle,selectTraits,readChoices,validId,retime,
  type RefVideo,type Analysis,type Profile,type Draft,type Removed,type TrashKind,type Exported} from '../../shared/reference.ts';
import {readEditable} from '../../shared/storyboard.ts';
import {editingReason} from '../pixel/edit.ts';
import {checkSubject} from '../pixel/direct.ts';

type Row=Record<string,unknown>;
const decode=<T>(row:Row)=>JSON.parse(String(row.payload)) as T;
const time=()=>new Date().toISOString();
const pending=(s:string)=>s==='running'||s==='queued';
const visible=(table:string,kind:TrashKind)=>"NOT EXISTS(SELECT 1 FROM studio_trash t WHERE t.kind='"+kind+"' AND t.id="+table+".id)";
export type Source={kind:'movie'|'export'|'upload';path:string;extension:string;id?:string;version?:number};
export type RefTask={ref:RefVideo;source:Source};
type Table='studio_references'|'studio_drafts';
const refTable='studio_references',draftTable='studio_drafts';
function requireRevision(actual:number,expected:unknown){
  if(actual!==expected)throw new ConflictError('内容已更新，请重新打开，避免覆盖其他修改');
}
function updateStamp<T extends Draft|RefVideo>(v:T,changes:Partial<T>):T{
  return {...v,...changes,updatedAt:time(),revision:v.revision+1};
}
export class StudioStore {
  db:DatabaseSync;projects:ProjectStore;pixels:PixelStore;
  constructor(projects:ProjectStore){
    this.projects=projects;this.db=projects.db;this.pixels=new PixelStore(projects);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS studio_references (
        id TEXT PRIMARY KEY, source_key TEXT NOT NULL UNIQUE, source TEXT NOT NULL, status TEXT NOT NULL,
        revision INTEGER NOT NULL, payload TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS studio_ref_status ON studio_references(status);
      CREATE TABLE IF NOT EXISTS studio_drafts (
        id TEXT PRIMARY KEY,status TEXT NOT NULL,revision INTEGER NOT NULL,payload TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS studio_draft_status ON studio_drafts(status);
    `);
  }
  private transaction<T>(run:()=>T):T{
    this.db.exec('BEGIN IMMEDIATE');
    try{const result=run();this.db.exec('COMMIT');return result}
    catch(error){if(this.db.isTransaction)this.db.exec('ROLLBACK');throw error}
  }
  private find<T>(table:Table,id:string,includeTrash=false){
    const kind=table===refTable?'reference':'draft';
    const row=this.db.prepare('SELECT * FROM '+table+' WHERE id=?'+(includeTrash?'':' AND '+visible(table,kind))).get(id);
    if(!row)throw new NotFoundError(table===refTable?'未找到这条参考片，请检查回收站':'未找到这份分镜，请检查回收站');
    return decode<T>(row);
  }
  private update<T extends RefVideo|Draft>(table:Table,before:T,changes:Partial<T>){
    const next=updateStamp(before,changes),kind=table===refTable?'reference':'draft';
    const result=this.db.prepare('UPDATE '+table+' SET status=?,revision=?,payload=? WHERE id=? AND revision=? AND '+visible(table,kind))
      .run(next.status,next.revision,JSON.stringify(next),next.id,before.revision);
    if(!result.changes)throw new ConflictError('内容已移走或有新修改，请重新打开');
    return next;
  }
  reference(id:string){return this.find<RefVideo>(refTable,id)}
  draft(id:string){return this.find<Draft>(draftTable,id)}
  source(id:string){
    const row=this.db.prepare('SELECT source FROM studio_references WHERE id=? AND '+visible(refTable,'reference')).get(id);
    if(!row)throw new NotFoundError('参考片不存在');
    return JSON.parse(String(row.source)) as Source;
  }
  exported():Exported[]{
    const rows=this.db.prepare("SELECT id,project_id,version,lesson,created_at FROM jobs WHERE status='succeeded' AND output IS NOT NULL AND "+visible('jobs','export')+' ORDER BY rowid DESC').all();
    return rows.map(row=>{
      const lesson=JSON.parse(String(row.lesson));
      return {id:String(row.id),projectId:String(row.project_id),version:Number(row.version),title:String(lesson.title),
        seconds:lesson.scenes.reduce((n:number,s:{durationSeconds:number})=>n+s.durationSeconds,0),createdAt:String(row.created_at)};
    });
  }
  library(){
    const references=this.db.prepare('SELECT payload FROM studio_references WHERE '+visible(refTable,'reference')+' ORDER BY rowid DESC').all().map(r=>decode<RefVideo>(r));
    const drafts=this.db.prepare('SELECT payload FROM studio_drafts WHERE '+visible(draftTable,'draft')+' ORDER BY rowid DESC').all()
      .map(r=>decode<Draft>(r)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
    const removed=this.db.prepare('SELECT summary FROM studio_trash ORDER BY deleted_at DESC').all().map(r=>JSON.parse(String(r.summary)) as Removed);
    return {references,drafts,removed,exports:this.exported()};
  }
  addReference(id:string,title:string,key:string,source:Source,analysis?:Analysis){
    if(!validId(id))throw new Error('参考片编号无效');
    return this.transaction(()=>{
      const existing=this.db.prepare('SELECT id FROM studio_references WHERE source_key=?').get(key);
      if(existing){
        if(this.db.prepare("SELECT 1 FROM studio_trash WHERE kind='reference' AND id=?").get(existing.id as string))
          throw new ConflictError('这条参考片在回收站，请先恢复它');
        return this.reference(String(existing.id));
      }
      const now=time();
      const ref:RefVideo={id,title:refTitle(title),origin:source.kind,sourceId:source.id,sourceVersion:source.version,revision:1,createdAt:now,updatedAt:now,
        status:analysis?'ready':'queued',message:analysis?'已读取原片分镜':'等待本机分析',progress:analysis?1:0,
        ...(analysis?{analysis,profile:analysis.detected}:{})};
      this.db.prepare('INSERT INTO studio_references VALUES(?,?,?,?,?,?)').run(id,key,JSON.stringify(source),ref.status,ref.revision,JSON.stringify(ref));
      return ref;
    });
  }
  editReference(id:string,input:unknown){
    const ref=this.reference(id);
    const body=objectOf(input,['revision','title','count','style','accent','structure','reset']);
    requireRevision(ref.revision,body.revision);
    if(ref.status!=='ready'||!ref.analysis||!ref.profile)throw new ConflictError('请等分析完成后再修改');
    const original=ref.analysis.detected;
    if(body.reset===true)return this.update(refTable,ref,{title:refTitle(body.title??ref.title),profile:original,customized:false});
    const count=body.count??ref.profile.starts.length;
    const rhythm=count===ref.profile.starts.length?ref.profile:count===original.starts.length?original:retime(original,count as number);
    const profile:Profile={seconds:original.seconds,starts:rhythm.starts,style:readArt(body.style??ref.profile.style),
      structure:readStory(body.structure??ref.profile.structure),accent:body.accent===undefined?ref.profile.accent:readAccent(body.accent)};
    return this.update(refTable,ref,{title:refTitle(body.title??ref.title),profile,customized:profile.structure!==original.structure||profile.style!==original.style||profile.accent!==original.accent||profile.starts.length!==original.starts.length});
  }
  retryReference(id:string){
    const ref=this.reference(id);
    if(pending(ref.status)||ref.origin==='movie')throw new ConflictError('当前不能重新分析这条参考片');
    return this.update(refTable,ref,{status:'queued',message:'等待重新分析',progress:0});
  }
  claimReference():RefTask|undefined {
    return this.transaction(()=>{
      const row=this.db.prepare("SELECT * FROM studio_references WHERE status='queued' ORDER BY rowid LIMIT 1").get();
      if(row)return {ref:this.update(refTable,decode<RefVideo>(row),{status:'running',message:'读取视频',progress:.02}),source:JSON.parse(String(row.source))};
    });
  }
  refProgress(id:string,progress:number,message:string){
    const ref=this.reference(id);
    if(ref.status==='running')this.update(refTable,ref,{progress,message});
  }
  completeReference(id:string,analysis:Analysis){
    const ref=this.reference(id);
    if(ref.status!=='running')throw new ConflictError('参考片没有在分析');
    const original=ref.analysis?.detected,saved=ref.profile,next=analysis.detected;
    const profile={...next};
    // Carry over only the user's corrections. A tone colour adjustment must not freeze
    // an older detector's guesses about the style, speaking structure or cut times.
    if(ref.customized&&original&&saved){
      if(saved.style!==original.style)profile.style=saved.style;
      if(saved.structure!==original.structure)profile.structure=saved.structure;
      if(saved.accent!==original.accent)profile.accent=saved.accent;
      if(saved.starts.length!==original.starts.length&&saved.starts.length!==next.starts.length){
        profile.starts=retime(next,saved.starts.length).starts;
      }
    }
    const customized=profile.style!==next.style||profile.structure!==next.structure||profile.accent!==next.accent||profile.starts.length!==next.starts.length;
    return this.update(refTable,ref,{analysis,profile,customized,status:'ready',progress:1,message:'已在本机分析'});
  }
  failReference(id:string,message:string){
    const ref=this.reference(id);
    if(ref.status==='running')return this.update(refTable,ref,{status:ref.analysis?'ready':'failed',message});
  }
  // HTTP accepts only a library id and independent switches. The immutable snapshot is built on this machine.
  brief(value:unknown):Brief {
    const body=objectOf(value,['prompt','seconds','engine','voiceId','polish','story','speech','visual','reference']);
    let reference;
    if(body.reference!==undefined){
      const r=objectOf(body.reference,['id','choices','revision']);
      if(!validId(r.id))throw new Error('参考片编号无效');
      const ref=this.reference(r.id);
      if(r.revision!==undefined)requireRevision(ref.revision,r.revision);
      if(ref.status!=='ready'||!ref.profile)throw new ConflictError('请先完成参考片分析');
      reference=selectTraits({id:r.id,title:ref.title,sourceVersion:ref.sourceVersion,profile:ref.profile},readChoices(r.choices));
    }
    return readBrief({...body,reference});
  }
  newDraft(input:Brief,model:string,manual?:unknown){
    const brief=readBrief({...input,speech:readSpeech(input.speech),polish:false});
    if(brief.story)throw new Error('面馆短剧请使用自动制作');
    const board=manual===undefined?undefined:readEditable(manual,brief);
    return this.transaction(()=>{
      if(!board){
        const active=this.db.prepare("SELECT payload FROM studio_drafts WHERE status IN ('queued','running')").all().map(r=>decode<Draft>(r));
        const same=active.find(d=>JSON.stringify(d.brief)===JSON.stringify(brief)&&d.model===model);
        if(same)return same;
        if(active.length>=3)throw new ConflictError('已有三份分镜在准备，请稍后再试');
      }
      const now=time();
      const draft:Draft={id:randomUUID(),title:board?.title??brief.prompt.slice(0,60),revision:1,brief,createdAt:now,updatedAt:now,
        status:board?'ready':'queued',model:board?'本机编辑':model,board,usage:null,message:board?'已保存到本机':'排队等待导演写稿'};
      this.db.prepare('INSERT INTO studio_drafts VALUES(?,?,?,?)').run(draft.id,draft.status,1,JSON.stringify(draft));
      return draft;
    });
  }
  claimDraft(){
    return this.transaction(()=>{
      const row=this.db.prepare("SELECT payload FROM studio_drafts WHERE status='queued' ORDER BY rowid LIMIT 1").get();
      if(row)return this.update(draftTable,decode<Draft>(row),{status:'running',message:'导演正在编写新选题的分镜'});
    });
  }
  finishDraft(id:string,board:Board,usage:Receipt|null){
    const draft=this.draft(id);
    if(draft.status!=='running')throw new ConflictError('分镜任务状态已改变');
    const validated=readBoard(board,draft.brief.seconds,draft.brief.reference?.pace);
    return this.update(draftTable,draft,{status:'ready',board:validated,title:validated.title,usage,message:'分镜已就绪，请核对内容'});
  }
  failDraft(id:string,message:string,usage:Receipt|null=null){
    const draft=this.draft(id);
    if(draft.status==='running')this.update(draftTable,draft,{status:'failed',message,usage});
  }
  editDraft(id:string,input:unknown){
    const draft=this.draft(id),data=objectOf(input,['revision','board','voiceId','speech','visual']);
    requireRevision(draft.revision,data.revision);
    if(draft.status!=='ready')throw new ConflictError('请等分镜就绪再修改');
    const brief=readBrief({...draft.brief,...(data.voiceId!==undefined?{voiceId:data.voiceId}:{}),
      ...(data.speech!==undefined?{speech:readSpeech(data.speech)}:{}),...(data.visual!==undefined?{visual:data.visual}:{})});
    const board=readEditable(data.board,brief);
    if(JSON.stringify(board)===JSON.stringify(draft.board)&&JSON.stringify(brief)===JSON.stringify(draft.brief))return draft;
    return this.update(draftTable,draft,{title:board.title,brief,board,message:'已保存到本机'});
  }
  approve(id:string,revision:unknown){
    const draft=this.draft(id);
    requireRevision(draft.revision,revision);
    if(draft.status!=='ready'||!draft.board)throw new ConflictError('请先完成并保存分镜');
    if(draft.board.shots.some(s=>s.lines.some(l=>!l.trim())))throw new Error('请先填写每一镜的讲稿');
    const reason=editingReason(draft.board,draft.brief.seconds);
    if(reason)throw new Error(reason+'，请先修改讲稿');
    checkSubject(draft.brief,draft.board.shots.flatMap(s=>s.lines));
    return this.pixels.approved(draft.brief,draft.model,{draftId:id,revision:draft.revision,board:draft.board});
  }
  recoverInterrupted(){
    for(const row of this.db.prepare("SELECT id FROM studio_references WHERE status='running'").all())
      this.failReference(String(row.id),'上次本机分析中断，可以重新分析');
    for(const row of this.db.prepare("SELECT id FROM studio_drafts WHERE status='running'").all())
      this.failDraft(String(row.id),'上次写稿中断。请先核对模型用量，不会自动重试');
  }
  remove(kind:TrashKind,id:string):Removed{
    return this.transaction(()=>{
      let title:string,status:string,seconds:number|undefined,version:number|undefined;
      if(kind==='movie'){
        const movie=this.pixels.list().find(m=>m.id===id);
        if(!movie)throw new NotFoundError('没有找到这条影片');
        title=movie.title;status=movie.status;seconds=movie.brief.seconds;version=movie.version;
        if(this.db.prepare("SELECT 1 FROM pixel_movies WHERE status IN ('queued','running') AND json_extract(spec,'$.sourceId')=?").get(id))
          throw new ConflictError('正在使用该版本重制影片，请等制作结束');
        if(this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='hybrid_jobs'").get()&&
          this.db.prepare("SELECT 1 FROM hybrid_jobs WHERE movie=? AND status IN ('queued','running')").get(id))
          throw new ConflictError('正在为该版本制作镜头或导出混合版，请等制作结束');
      }else if(kind==='reference'){
        const ref=this.reference(id);
        title=ref.title;status=ref.status;seconds=ref.profile?.seconds;
      }else if(kind==='draft'){
        const draft=this.draft(id);title=draft.title;status=draft.status;seconds=draft.brief.seconds;
      }else if(kind==='export'){
        const job=this.exported().find(j=>j.id===id);
        if(!job)throw new NotFoundError('没有找到这次导出');
        title=job.title;status='succeeded';seconds=job.seconds;version=job.version;
      }else throw new Error('未知条目类型');
      if(pending(status))throw new ConflictError('正在处理的任务无法删除，请等任务结束');
      const result={id,title,kind,seconds,version,deletedAt:time()};
      this.db.prepare('INSERT INTO studio_trash VALUES(?,?,?,?)').run(kind,id,result.deletedAt,JSON.stringify(result));
      return result;
    });
  }
  restore(kind:TrashKind,id:string){
    const result=this.db.prepare('DELETE FROM studio_trash WHERE kind=? AND id=?').run(kind,id);
    if(!result.changes)throw new NotFoundError('回收站中没有这条记录');
  }
}
