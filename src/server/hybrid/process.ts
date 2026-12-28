import {join} from 'node:path';
import {unlink} from 'node:fs/promises';
import {movieDir} from '../pixel/files.ts';
import {HybridStore,jobDir,type WorkItem} from './store.ts';
import {generateLtx} from './ltx.ts';
import {prepareClip} from './media.ts';
import {renderHybrid,renderLocalShot} from './render.ts';

export async function workHybrid(store:HybridStore,job:WorkItem){
  const {movieId,id}=job;
  const dir=jobDir(movieId,id),input=join(dir,'input.bin');
  const progress=(p:number)=>store.progress(id,p);
  try{
    const film=store.film(movieId);
    if(job.kind==='export'){
      const {edits}=store.version(movieId,job.versionId!);
      const clips:Record<string,{path:string;frames:number}>={};
      for(const e of edits){
        if(!e.clipId||e.layout==='original'||clips[e.clipId])continue;
        const source=store.file(movieId,e.clipId);
        clips[e.clipId]={path:source.path,frames:source.job.frames!};
      }
      await renderHybrid(dir,film,edits,clips,join(movieDir(movieId),'film.mp4'),progress);
      store.complete(job,{width:1920,height:1080,frames:film.frames},'已导出带原声的混合版');
    }else if(job.kind==='local'){
      await renderLocalShot(dir,film,job.shot!,job.local!,progress);
      store.complete(job,{width:1920,height:1080,frames:film.shots[job.shot!].frames},'本机动画已就绪');
    }else{
      if(job.kind==='ltx'){
        await generateLtx({prompt:job.prompt!,seed:job.seed!,frames:film.shots[job.shot!].frames},input);
      }
      progress(.72);
      const info=await prepareClip(input,join(dir,'film.mp4'));
      store.complete(job,info,'视频素材已就绪');
    }
  }catch(e){
    const message=e instanceof Error?e.message:'';
    const safe=/^[\u3400-\u9fff]|^LTX /.test(message)&&!/[\\/\r\n]/.test(message);
    store.complete(job,null,safe?message.slice(0,180):'本机处理失败，请检查素材、FFmpeg 与渲染环境。原片和版本已保留。');
    if(!safe)console.error('混合制作任务失败',id,e);
  }finally{
    if(job.kind==='import'||job.kind==='ltx')await unlink(input).catch(()=>{});
  }
}
