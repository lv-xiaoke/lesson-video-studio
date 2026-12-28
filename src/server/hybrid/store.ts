import {randomUUID} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import type {Film} from '../../shared/pixel.ts';
import {uploadLimit,type HybridJob,type HybridState,type HybridVersion} from '../../shared/hybrid.ts';
import {ConflictError,NotFoundError,type ProjectStore} from '../db/store.ts';
import {movieDir} from '../pixel/files.ts';
import {PixelStore} from '../pixel/store.ts';
import {integer,object,readEdits,readLocal,words} from './validation.ts';

type Row=Record<string,unknown>;
export type WorkItem=HybridJob & {movieId:string};
const uuid=/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/;
export function jobDir(movie:string,id:string){
  if(!uuid.test(id))throw new NotFoundError('无效的素材编号');
  return join(movieDir(movie),'hybrid',id);
}
function decode(row:Row):HybridJob{
  return {...JSON.parse(String(row.spec)),id:row.id,status:row.status,progress:row.progress,message:row.message,
    createdAt:row.created,startedAt:row.started,elapsedMs:row.elapsed,...JSON.parse(String(row.result))};
}
function snapshot(row:Row):HybridVersion{
  return {id:String(row.id),name:String(row.name),edits:JSON.parse(String(row.edits)),createdAt:String(row.created)};
}
export class HybridStore {
  db:ProjectStore['db'];
  pixels:PixelStore;
  constructor(projects:ProjectStore){
    this.db=projects.db;
    this.pixels=new PixelStore(projects);
    this.db.exec('CREATE TABLE IF NOT EXISTS hybrid_versions (id TEXT PRIMARY KEY,movie TEXT NOT NULL,name TEXT NOT NULL,edits TEXT NOT NULL,created TEXT NOT NULL);'+
      'CREATE INDEX IF NOT EXISTS hybrid_version_source ON hybrid_versions(movie);'+
      "CREATE TABLE IF NOT EXISTS hybrid_jobs (id TEXT PRIMARY KEY,movie TEXT NOT NULL,spec TEXT NOT NULL,status TEXT NOT NULL,progress REAL NOT NULL,message TEXT NOT NULL,created TEXT NOT NULL,started TEXT,elapsed INTEGER,result TEXT NOT NULL DEFAULT '{}');"+
      'CREATE INDEX IF NOT EXISTS hybrid_job_source ON hybrid_jobs(movie);'+
      'CREATE INDEX IF NOT EXISTS hybrid_queue ON hybrid_jobs(status,created);');
  }
  film(movie:string):Film{
    if(this.pixels.detail(movie).status!=='succeeded')throw new ConflictError('请先完成原片制作');
    const dir=movieDir(movie),timeline=join(dir,'timeline.json');
    if(!existsSync(timeline)||!existsSync(join(dir,'film.mp4')))throw new NotFoundError('原片文件或时间轴不可用');
    return JSON.parse(readFileSync(timeline,'utf8'));
  }
  jobs(movie:string){
    return this.db.prepare('SELECT * FROM hybrid_jobs WHERE movie=? ORDER BY rowid DESC').all(movie).map(decode);
  }
  state(movie:string):HybridState{
    return {film:this.film(movie),jobs:this.jobs(movie),
      versions:this.db.prepare('SELECT * FROM hybrid_versions WHERE movie=? ORDER BY rowid DESC').all(movie).map(snapshot)};
  }
  version(movie:string,id:string){
    const row=this.db.prepare('SELECT * FROM hybrid_versions WHERE movie=? AND id=?').get(movie,id);
    if(!row)throw new NotFoundError('这个版本不可用');
    return snapshot(row);
  }
  save(movie:string,body:unknown){
    const data=object(body,['action','edits','name']);
    const film=this.film(movie);
    const name=words(data.name,36,'版本名称').trim();
    const edits=readEdits(data.edits,film,this.jobs(movie));
    const id=randomUUID(),createdAt=new Date().toISOString();
    this.db.prepare('INSERT INTO hybrid_versions (id,movie,name,edits,created) VALUES(?,?,?,?,?)')
      .run(id,movie,name,JSON.stringify(edits),createdAt);
    return {id,name,edits,createdAt};
  }
  enqueue(movie:string,raw:unknown,bytes?:Buffer){
    const film=this.film(movie);
    const kind=object(raw).action;
    const id=randomUUID(),createdAt=new Date().toISOString();
    const base={id,progress:0,status:'queued' as const,message:'等待本机制作程序',createdAt,startedAt:null,elapsedMs:null};
    let job:HybridJob;
    if(kind==='export'){
      const v=this.version(movie,words(object(raw,['action','versionId']).versionId,36,'版本编号'));
      job={...base,kind,name:v.name,versionId:v.id,shot:null};
    }else{
      const shot=integer(object(raw).shot,film.shots.length-1,'分镜序号');
      if(kind==='local'){
        const local=readLocal(object(raw,['action','shot','local']).local);
        job={...base,shot,kind,local,name:local.title||film.shots[shot].title};
      }else if(kind==='ltx'){
        const b=object(raw,['action','shot','prompt','seed','anonymousOnly']);
        if(b.anonymousOnly!==true)throw new Error('请确认仅发送提示词到免费的匿名演示');
        const prompt=words(b.prompt,2000,'提示词').trim(),seed=integer(b.seed,4294967295,'随机种子');
        job={...base,shot,kind,prompt,seed,name:'LTX · '+prompt.slice(0,32)};
      }else if(kind==='import'){
        const b=object(raw,['action','shot','name']);
        if(!bytes?.length||bytes.length>uploadLimit)throw new Error('请提供不超过 200 MB 的视频文件');
        const safe=words(b.name,255,'文件名').split(/[\\/]/).at(-1)?.slice(0,80);
        job={...base,shot,kind,name:safe||'本地视频'};
      }else throw new Error('仅支持本机制作、文件导入和匿名免费演示');
    }
    // Enqueue only after the full input exists. A worker cannot claim a partial upload.
    const dir=jobDir(movie,id);
    const src=join(dir,'input.bin');
    mkdirSync(dir,{recursive:true});
    try{
      if(kind==='import')writeFileSync(src,bytes!,{flag:'wx'});
      this.db.exec('BEGIN IMMEDIATE');
      try{
        this.pixels.detail(movie);
        const active=this.db.prepare("SELECT * FROM hybrid_jobs WHERE movie=? AND status IN ('queued','running')").all(movie).map(decode);
        if(active.some(j=>job.shot===null?j.versionId===job.versionId:j.shot===job.shot))
          throw new ConflictError('同一镜头或版本已有任务在处理，请稍候');
        this.db.prepare("INSERT INTO hybrid_jobs (id,movie,spec,status,progress,message,created) VALUES(?,?,?,'queued',0,?,?)")
          .run(id,movie,JSON.stringify(job),job.message,createdAt);
        this.db.exec('COMMIT');
      }catch(e){if(this.db.isTransaction)this.db.exec('ROLLBACK');throw e}
    }catch(e){if(existsSync(src))unlinkSync(src);throw e}
    return job;
  }
  claim():WorkItem|undefined{
    const row=this.db.prepare("UPDATE hybrid_jobs SET status='running',started=?,message='正在处理',progress=0.02 WHERE id=(SELECT id FROM hybrid_jobs WHERE status='queued' ORDER BY rowid LIMIT 1) AND status='queued' RETURNING *").get(new Date().toISOString());
    if(row)return {...decode(row),movieId:String(row.movie)};
  }
  progress(id:string,value:number){
    const p=Math.max(.02,Math.min(.99,value));
    this.db.prepare("UPDATE hybrid_jobs SET progress=? WHERE id=? AND status='running' AND progress<?").run(p,id,p);
  }
  complete(job:WorkItem,result:{width:number;height:number;frames:number}|null,message:string){
    const elapsed=Math.max(0,Date.now()-Date.parse(job.startedAt!));
    this.db.prepare("UPDATE hybrid_jobs SET status=?,message=?,elapsed=?,progress=?,result=? WHERE id=? AND status='running'")
      .run(result?'succeeded':'failed',message,elapsed,result?1:0,JSON.stringify(result||{}),job.id);
  }
  recover(){
    this.db.prepare("UPDATE hybrid_jobs SET status='failed',progress=0,elapsed=max(0,? - unixepoch(started,'subsec')*1000),message='上次制作中断，未自动重试，原片和已保存的版本可继续使用。' WHERE status='running'").run(Date.now());
  }
  file(movie:string,id:string){
    this.pixels.detail(movie);
    const row=this.db.prepare("SELECT * FROM hybrid_jobs WHERE id=? AND movie=? AND status='succeeded'").get(id,movie);
    if(!row)throw new NotFoundError('素材不可用');
    return {job:decode(row),path:join(jobDir(movie,id),'film.mp4')};
  }
}
