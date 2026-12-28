import {createReadStream,statSync,readFileSync,existsSync,writeFileSync,renameSync} from 'node:fs';
import {Readable} from 'node:stream';
import {join} from 'node:path';
import {managedPath} from '../storage/index.ts';
import {NotFoundError} from '../db/store.ts';
import type {Detail,Movie,Status} from '../../shared/pixel.ts';

const assets:Record<string,string>={
  'film.mp4':'video/mp4','poster.png':'image/png','captions.srt':'application/x-subrip; charset=utf-8',
  'timeline.json':'application/json; charset=utf-8','quality.json':'application/json; charset=utf-8',
  'storyboard.jpg':'image/jpeg','script.txt':'text/plain; charset=utf-8'
};
export function assetType(name:string,status:Status) {
  if(status!=='succeeded'||!Object.hasOwn(assets,name))throw new NotFoundError('文件不可用');
  return assets[name];
}
export function byteRange(header:string,size:number):[number,number]{
  const match=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!match||(!match[1]&&!match[2]))throw new Error('invalid range');
  const a=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const b=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||b<a)throw new Error('invalid range');
  return [a,b];
}
export function movieDir(id:string) {
  if(!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id))throw new NotFoundError('无效的影片编号');
  return managedPath('pixel/'+id);
}
export function saveJson(file:string,obj:unknown){
  writeFileSync(file+'.part',JSON.stringify(obj,null,2)+'\n','utf8');
  renameSync(file+'.part',file);
}
export function inspect(movie:Movie):Detail {
  const dir=movieDir(movie.id);
  const obj=(name:string)=>existsSync(join(dir,name))?JSON.parse(readFileSync(join(dir,name),'utf8')):undefined;
  return {...movie,hasReply:existsSync(join(dir,'reply.json')),hasEdit:existsSync(join(dir,'editor-reply.json')),
    board:(obj('edited.json')??obj('director.json'))?.board,film:obj('timeline.json'),
    report:movie.status==='succeeded'?obj('quality.json'):undefined};
}
export function deliver(req:Request,movie:Movie,name:string) {
  const contentType=assetType(name,movie.status);
  const path=join(movieDir(movie.id),name);
  return streamAsset(req,path,contentType,name,movie.title);
}
export function streamAsset(req:Request,path:string,contentType:string,name:string,title:string) {
  const size=statSync(path,{throwIfNoEntry:false})?.size;
  if(!size)throw new NotFoundError('成片文件不可用');
  const range=req.headers.get('range');
  let start=0,end=size-1;
  const headers=new Headers({'Cache-Control':'private, no-cache','Content-Type':contentType,
    'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});
  if(range){
    try{[start,end]=byteRange(range,size)}
    catch{return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})}
    headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
  }
  headers.set('Content-Length',String(end-start+1));
  if(new URL(req.url).searchParams.has('download')){
    const ext=name.split('.').at(-1);
    const stem=title.replace(/[\\/:*?"<>|]/g,'').slice(0,48).toWellFormed();
    headers.set('Content-Disposition',"attachment; filename=\""+name+"\"; filename*=UTF-8''"+encodeURIComponent(stem+'.'+ext).replaceAll("'","%27"));
  }
  const stream=req.method==='HEAD'?null:Readable.toWeb(createReadStream(path,{start,end})) as ReadableStream<Uint8Array>;
  return new Response(stream,{status:range?206:200,headers});
}
