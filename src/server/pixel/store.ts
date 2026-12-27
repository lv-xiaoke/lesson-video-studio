import {readSpeech,type LocalSpeech} from '../../shared/local-speech.ts';
import {randomUUID} from 'node:crypto';
import {type ProjectStore, ConflictError, NotFoundError} from '../db/store.ts';
import {VoiceStore} from '../voices/store.ts';
import {groupTakes,readBrief,readBoard,type Brief,type Movie,type Phase,type Receipt,type Board} from '../../shared/pixel.ts';

export type Work = Movie & {voiceHash:string};
export type LockedBoard = {draftId:string;revision:number;board:Board};
function decode(row: Record<string,unknown>):Work {
  return {...JSON.parse(String(row.spec)),id:String(row.id),status:row.status,phase:row.phase,
    progress:Number(row.progress),message:String(row.message),title:String(row.title),
    createdAt:String(row.created_at), updatedAt:String(row.updated_at),
    usage:row.usage?JSON.parse(String(row.usage)):null};
}
function publicMovie(row: Record<string,unknown>):Movie {
  const {voiceHash:_,...movie}=decode(row);
  return movie;
}
export class PixelStore {
  projects:ProjectStore;
  voices:VoiceStore;
  constructor(projects:ProjectStore){
    this.projects=projects;
    this.voices=new VoiceStore(projects);
    projects.db.exec('CREATE TABLE IF NOT EXISTS studio_renders (movie_id TEXT PRIMARY KEY,draft_id TEXT NOT NULL,revision INTEGER NOT NULL,board TEXT NOT NULL); CREATE INDEX IF NOT EXISTS studio_render_source ON studio_renders(draft_id,revision)');
    projects.db.exec('CREATE TABLE IF NOT EXISTS pixel_movies (id TEXT PRIMARY KEY, spec TEXT NOT NULL, status TEXT NOT NULL, phase TEXT NOT NULL, progress REAL NOT NULL, message TEXT NOT NULL, title TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, usage TEXT); CREATE INDEX IF NOT EXISTS pixel_status ON pixel_movies(status, created_at)');
  }
  voiceOptions(){
    // Prefer a previously used local voice. No voice content or path is returned.
    const voices=this.voices.list();
    const scores=new Map<string,number>();
    for(const p of this.projects.list().slice(0,10)){
      for(const scene of p.lesson.scenes){
        const id=scene.voice?.voiceId;
        if(id)scores.set(id,(scores.get(id)||0)+1);
      }
    }
    return voices.map(({name,id})=>({id,name})).sort((a,b)=>(scores.get(b.id)||0)-(scores.get(a.id)||0));
  }
  list(): Movie[] {
    const rows=this.projects.db.prepare("SELECT m.*,t.deleted_at FROM pixel_movies m LEFT JOIN studio_trash t ON t.kind='movie' AND t.id=m.id ORDER BY m.rowid DESC").all();
    const movies=rows.map(publicMovie);
    // Assign ordinals before hiding deleted entries. Restoring an old version never renumbers a newer one.
    for(const group of groupTakes(movies))group.forEach((m,i)=>m.version=group.length-i);
    return movies.filter((_,i)=>!rows[i].deleted_at);
  }
  detail(id:string):Movie {
    const row=this.projects.db.prepare("SELECT * FROM pixel_movies WHERE id=? AND NOT EXISTS(SELECT 1 FROM studio_trash WHERE kind='movie' AND id=pixel_movies.id)").get(id);
    if(!row)throw new NotFoundError('未找到这条影片');
    return publicMovie(row);
  }
  // A failed remaster can still read its original, even if the user has since
  // moved that original to the bin. This lookup is private to queued work.
  remasterParent(job:Work):Movie{
    const row=this.projects.db.prepare("SELECT parent.* FROM pixel_movies child JOIN pixel_movies parent ON parent.id=json_extract(child.spec,'$.sourceId') WHERE child.id=? AND child.status='running' AND parent.status='succeeded'").get(job.id);
    if(!row||row.id!==job.sourceId)throw new NotFoundError('原版分镜不可用');
    return publicMovie(row);
  }
  remaster(sourceId:string,speech?:LocalSpeech){
    const source=this.detail(sourceId);
    if(source.status!=='succeeded')throw new ConflictError('只能重制已完成的影片');
    const voice=this.voices.active(source.brief.voiceId!);
    const row=this.projects.db.prepare('SELECT spec FROM pixel_movies WHERE id=?').get(sourceId);
    if(JSON.parse(String(row?.spec)).voiceHash!==voice.hash)throw new ConflictError('音色版本已改变，无法复用原录音');
    return this.queue({...source.brief,...(speech?{speech:readSpeech(speech)}:{}),polish:false},source.model,sourceId);
  }
  enqueue(input:Brief,model:string){return this.queue({...input,speech:readSpeech(input.speech)},model)}
  approved(input:Brief,model:string,locked:LockedBoard){
    return this.queue({...input,speech:readSpeech(input.speech),polish:false},model,undefined,locked);
  }
  priorRender(draftId:string,current:string){
    const row=this.projects.db.prepare("SELECT m.id FROM studio_renders r JOIN pixel_movies m ON m.id=r.movie_id WHERE r.draft_id=? AND m.id<>? AND m.status='succeeded' ORDER BY m.rowid DESC LIMIT 1").get(draftId,current);
    return row?String(row.id):undefined;
  }
  lockedBoard(id:string){
    const row=this.projects.db.prepare('SELECT board FROM studio_renders WHERE movie_id=?').get(id);
    if(!row)throw new Error('已确认的分镜快照不可用，已停止制作');
    return JSON.parse(String(row.board)) as Board;
  }
  private queue(input:Brief,model:string,sourceId?:string,locked?:LockedBoard){
    const brief=readBrief(input);
    brief.voiceId??=this.voiceOptions()[0]?.id;
    if(!brief.voiceId)throw new Error('请先在音色库添加一个可用的本地音色');
    const v=this.voices.active(brief.voiceId);
    const spec=JSON.stringify({brief,model,voiceHash:v.hash,voiceName:v.name,sourceId,draftId:locked?.draftId,draftRevision:locked?.revision});
    const db=this.projects.db;
    db.exec('BEGIN IMMEDIATE');
    try{
      if(sourceId)this.detail(sourceId);
      if(locked){
        const current=db.prepare("SELECT revision FROM studio_drafts WHERE id=? AND status='ready' AND NOT EXISTS(SELECT 1 FROM studio_trash WHERE kind='draft' AND id=studio_drafts.id)").get(locked.draftId);
        if(!current||current.revision!==locked.revision)throw new ConflictError('分镜已更新，请重新打开再确认');
      }
      const active=db.prepare("SELECT id,spec FROM pixel_movies WHERE status IN ('queued','running')").all();
      const same=active.find(row=>row.spec===spec);
      if(same){db.exec('COMMIT');return this.detail(String(same.id))}
      if(active.length>=3)throw new ConflictError('已有三条影片在制作中，请稍后再试');
      const id=randomUUID(), now=new Date().toISOString();
      db.prepare("INSERT INTO pixel_movies VALUES(?,?,'queued','queued',0,?,?,?,?,NULL)")
        .run(id,spec,'正在等待本机制作程序',brief.prompt.slice(0,60),now,now);
      if(locked)db.prepare('INSERT INTO studio_renders VALUES(?,?,?,?)').run(id,locked.draftId,locked.revision,JSON.stringify(readBoard(locked.board,brief.seconds,brief.reference?.pace)));
      db.exec('COMMIT');return this.detail(id);
    }catch(error){if(db.isTransaction)db.exec('ROLLBACK');throw error}
  }
  claim():Work|undefined {
    const r=this.projects.db.prepare("UPDATE pixel_movies SET status='running',updated_at=? WHERE id=(SELECT id FROM pixel_movies WHERE status='queued' ORDER BY created_at,rowid LIMIT 1) AND status='queued' RETURNING *").get(new Date().toISOString());
    return r?decode(r):undefined;
  }
  record(id:string,title:string,usage:Receipt|null){
    this.projects.db.prepare("UPDATE pixel_movies SET title=?,usage=?,updated_at=? WHERE id=? AND status='running'").run(title,JSON.stringify(usage),new Date().toISOString(),id);
  }
  progress(id:string,phase:Phase,p:number,message:string){
    const percent=Math.max(0,Math.min(p,.999));
    this.projects.db.prepare("UPDATE pixel_movies SET phase=?,progress=?,message=?,updated_at=? WHERE id=? AND status='running' AND progress<=?")
      .run(phase,percent,message.slice(0,180),new Date().toISOString(),id,percent);
  }
  finish(id:string){
    this.projects.db.prepare("UPDATE pixel_movies SET status='succeeded',phase='ready',progress=1,message='成片已通过检查',updated_at=? WHERE id=? AND status='running'").run(new Date().toISOString(),id);
  }
  fail(id:string,reason:string){
    this.projects.db.prepare("UPDATE pixel_movies SET status='failed',message=?,updated_at=? WHERE id=? AND status='running'")
      .run(reason.slice(0,250),new Date().toISOString(),id);
  }
  recoverInterrupted(){
    this.projects.db.prepare("UPDATE pixel_movies SET status='failed',message='上次制作中断，已完成的分镜和有效配音会保留',updated_at=? WHERE status='running'").run(new Date().toISOString());
  }
  resume(id:string,polish=false){
    const movie=this.detail(id);
    const voice=this.voices.active(movie.brief.voiceId!);
    const row=this.projects.db.prepare('SELECT spec FROM pixel_movies WHERE id=?').get(id);
    const spec=JSON.parse(String(row?.spec));
    if(spec.voiceHash!==voice.hash)throw new ConflictError('音色已变更，请重新制作');
    if(polish&&!spec.draftId&&!spec.sourceId&&!spec.brief.story)spec.brief.polish=true;
    else delete spec.brief.polish;
    const next=JSON.stringify(spec);
    const result=this.projects.db.prepare("UPDATE pixel_movies SET spec=?,status='queued',phase='queued',progress=0,message='已加入队列，等待恢复',updated_at=? WHERE id=? AND status='failed' AND NOT EXISTS(SELECT 1 FROM studio_trash WHERE kind='movie' AND id=pixel_movies.id) AND NOT EXISTS(SELECT 1 FROM pixel_movies WHERE status IN ('queued','running') AND spec=?) AND (SELECT count(*) FROM pixel_movies WHERE status IN ('queued','running'))<3")
      .run(next,new Date().toISOString(),id,next);
    if(!result.changes)throw new ConflictError('仅可恢复中断且未在排队的影片');
    return this.detail(id);
  }
}
