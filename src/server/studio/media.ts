import {randomUUID,createHash} from 'node:crypto';
import {createReadStream,createWriteStream,statSync} from 'node:fs';
import {mkdir,unlink} from 'node:fs/promises';
import {extname} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import {referenceFolder,fromMovie} from './analysis.ts';
import {managedPath} from '../storage/index.ts';
import {NotFoundError} from '../db/store.ts';
import {inspect,byteRange} from '../pixel/files.ts';
import {localMutation} from '../http.ts';
import {fileFormats,maxBytes,refTitle,validId,objectOf} from '../../shared/reference.ts';
import type {StudioStore} from './store.ts';

export function importExisting(store:StudioStore,body:unknown){
  const {kind,id}=objectOf(body,['kind','id']);
  if(!validId(id))throw new Error('作品编号无效');
  if(kind==='movie'){
    const movie=inspect(store.pixels.detail(id));
    const analysis=fromMovie(movie);
    const path='pixel/'+id+'/film.mp4';
    if(!statSync(managedPath(path),{throwIfNoEntry:false})?.isFile())throw new NotFoundError('原影片文件不存在');
    const version=store.pixels.list().find(v=>v.id===id)?.version;
    return store.addReference(randomUUID(),movie.title,'movie-'+id,{kind,id,version,path,extension:'mp4'},analysis);
  }
  if(kind==='export'){
    const job=store.projects.job(id);
    if(job?.status!=='succeeded'||!job.output)throw new NotFoundError('找不到已完成的课程视频');
    const path=job.output;
    if(!statSync(managedPath(path),{throwIfNoEntry:false})?.isFile())throw new NotFoundError('课程视频不存在，请重新导出');
    return store.addReference(randomUUID(),job.lesson.title,'export-'+id,{kind,id,version:job.version,path,extension:'mp4'});
  }
  throw new Error('只能引用本机作品或导出的课程');
}
export async function importUpload(store:StudioStore,request:Request){
  localMutation(request,maxBytes);
  const filename=decodeURIComponent(request.headers.get('x-video-name')||'').split(/[\\/]/).at(-1)||'';
  const ext=extname(filename);
  const extension=ext.slice(1).toLowerCase();
  if(!fileFormats.includes(extension))throw new Error('请使用 MP4、MOV、M4V、WebM 或 MKV 视频');
  const title=refTitle(filename.slice(0,-ext.length).trim().slice(0,100)||'新参考片');
  const reader=request.body?.getReader();
  if(!reader)throw new Error('没有收到文件');
  const id=randomUUID(),folder=referenceFolder(id);
  const path=folder+'/source.'+extension,absolute=managedPath(path);
  const hash=createHash('sha256');
  await mkdir(managedPath(folder),{recursive:true});
  let size=0,retain=false;
  async function* chunks(){
    while(true){
      const {value,done}=await reader!.read();
      if(done)break;
      size+=value.length;
      if(size>maxBytes){await reader!.cancel();throw new Error('视频不能大于 512 MB')}
      hash.update(value);yield value;
    }
  }
  try{
    await pipeline(chunks(),createWriteStream(absolute,{flags:'wx'}));
    if(!size)throw new Error('视频文件为空');
    const ref=store.addReference(id,title,'file-'+hash.digest('hex'),{kind:'upload',extension,path});
    retain=ref.id===id;
    return ref;
  }finally{
    reader.releaseLock();
    if(!retain)await unlink(absolute).catch(()=>{});
  }
}
export function streamMedia(req:Request,relative:string,type:string){
  const file=managedPath(relative),size=statSync(file,{throwIfNoEntry:false})?.size;
  if(!size)throw new NotFoundError('预览还未生成，或原文件已被移动');
  const range=req.headers.get('range');
  const headers=new Headers({'Cache-Control':'private, no-store','Content-Type':type,'Accept-Ranges':'bytes',
    'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'});
  let start=0,end=size-1;
  if(range){
    try{[start,end]=byteRange(range,size)}
    catch{return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})}
    headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
  }
  headers.set('Content-Length',String(end-start+1));
  return new Response(req.method==='HEAD'?null:Readable.toWeb(createReadStream(file,{start,end})) as ReadableStream<Uint8Array>,
    {status:range?206:200,headers});
}
export function refAsset(req:Request,store:StudioStore,id:string,asset:string){
  const ref=store.reference(id),source=store.source(id);
  if(!ref.analysis||!['poster','strip','preview'].includes(asset))throw new NotFoundError('没有这项预览');
  const internal=source.kind==='movie';
  const root=internal?'pixel/'+source.id:referenceFolder(id);
  if(asset==='preview')return streamMedia(req,internal?source.path:root+'/preview.mp4','video/mp4');
  if(asset==='strip')return streamMedia(req,root+(internal?'/storyboard.jpg':'/strip.jpg'),'image/jpeg');
  return streamMedia(req,root+(internal?'/poster.png':'/poster.jpg'),internal?'image/png':'image/jpeg');
}
