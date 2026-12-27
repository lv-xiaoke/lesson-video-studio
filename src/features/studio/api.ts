import type {Brief} from '@/shared/pixel';
import {maxBytes,fileFormats,type Choice,type RefVideo,type ReadyReference,type TrashKind} from '@/shared/reference';

export type Submission=Omit<Brief,'reference'> & {reference?:{id:string;choices:Choice;revision:number}};
export type Removal={kind:TrashKind;id:string;title:string;version?:number;poster?:string;seconds?:number;createdAt?:string;others?:number};
export const types={movie:'短片',draft:'分镜草稿',reference:'参考视频',export:'课程成片'};
export const ready=(r?:RefVideo):r is ReadyReference=>!!r&&r.status==='ready'&&!!r.analysis&&!!r.profile;
export const pending=(v:string)=>v==='queued'||v==='running';
export const problem=(e:unknown)=>e instanceof Error?e.message:'操作未完成，请重试';
export const mediaPath=(id:string,kind:'movie'|'export'='movie')=>kind==='movie'?'/api/pixel/'+id+'/film.mp4':'/api/exports/'+id+'/watch';
export const poster=(id:string)=>'/api/pixel/'+id+'/poster.png';
export const fromSource=(id:string,kind:'movie'|'export')=>request<RefVideo>('/api/references',{id,kind});
export const dateText=(s:string)=>new Date(s).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric',year:'numeric'});
export async function request<T>(url:string,body?:unknown):Promise<T>{
  const response=await fetch(url,body===undefined?{cache:'no-store'}:{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw new Error(data?.error||'本机服务没有响应，请重试');
  return data as T;
}
export function studio<T>(action:string,input:object={}){
  return request<T>('/api/studio',{action,...input});
}
export function upload(file:File,progress:(p:number)=>void,signal:AbortSignal){
  return new Promise<RefVideo>((resolve,reject)=>{
    if(!fileFormats.includes(file.name.toLowerCase().split('.').pop()||'')||!file.size||file.size>maxBytes)
      return reject(new Error('请选择不超过 512 MB 的 MP4、MOV、M4V、WebM 或 MKV 视频'));
    const x=new XMLHttpRequest();
    x.open('POST','/api/references');
    x.setRequestHeader('X-Video-Name',encodeURIComponent(file.name));
    x.setRequestHeader('Content-Type',file.type||'application/octet-stream');
    x.responseType='json';
    x.upload.onprogress=e=>{if(e.lengthComputable)progress(Math.round(e.loaded/e.total*100))};
    x.onload=()=>x.status>=200&&x.status<300&&x.response?.id?resolve(x.response):
      reject(new Error(x.response?.error||'没有保存这条参考视频，请检查视频格式和大小'));
    x.onerror=()=>reject(new Error('无法连接本机服务，请稍后重试'));
    x.onabort=()=>reject(new Error('已中止传输'));
    signal.addEventListener('abort',()=>x.abort(),{once:true});
    x.send(file);
  });
}
