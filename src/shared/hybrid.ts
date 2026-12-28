import {FPS, actions, moods, places, props, sceneNames, type Beat, type Film, type Status} from './pixel.ts';

export type ClipSource = {src:string; frames:number};
export type LocalShot = {
  place:keyof typeof places; action:keyof typeof actions; prop:keyof typeof props;
  mood:keyof typeof moods; scene:keyof typeof sceneNames;
  title:string; left:string; right:string;
};
export const layouts = {original:'原动画',replace:'铺满画面',split:'左右分屏',inset:'画中画'} as const;
export type ShotEdit = {
  clipId:string|null;
  layout:keyof typeof layouts;
  offset:number;
  span?:{start:number;end:number};
  fit:'contain'|'cover';
  board:{visible:boolean; title:string; text:string};
  number:{visible:boolean; text:string; from:number};
  captions:{visible:boolean; lines:Record<string,string>};
  example?:{claim:number; last:number};
  labels?:Pick<LocalShot,'title'|'left'|'right'>;
};
export type HybridVersion = {id:string; name:string; edits:ShotEdit[]; createdAt:string};
export const sources={local:'本机动画',import:'本地视频',ltx:'LTX 免费生成',export:'本机导出'} as const;
export type HybridJob = {
  id:string; kind:keyof typeof sources; shot:number|null; name:string;
  status:Status; progress:number; message:string; createdAt:string;
  startedAt:string|null; elapsedMs:number|null; versionId?:string;
  frames?:number; width?:number; height?:number; prompt?:string; seed?:number; local?:LocalShot;
};
export type HybridState={film:Film; versions:HybridVersion[]; jobs:HybridJob[]};
export const uploadLimit=200*1024*1024;
export const pending=(job:HybridJob)=>job.status==='queued'||job.status==='running';

export function originalEdits(film:Film):ShotEdit[]{
  return film.shots.map((s,i)=>{
    const demo=film.demonstrations?.[i];
    const hasPage=demo&&'claim' in demo;
    return {
      clipId:null,layout:'original',offset:0,fit:'contain',
      board:{visible:false,title:s.title,text:[s.left,s.right].filter(Boolean).join('  ·  ')},
      number:{visible:false,text:hasPage?String(demo.claim):'',from:Math.max(0,Math.min(s.frames-1,hasPage?demo.first:s.first))},
      captions:{visible:true,lines:{}},
    };
  });
}
export function directEdits(edits:ShotEdit[]):ShotEdit[]{
  return edits.map(e=>({
    clipId:e.clipId,layout:e.clipId?'replace':'original',fit:'contain',offset:0,
    board:{...e.board,visible:false},number:{...e.number,visible:false},captions:{visible:true,lines:{}}
  }));
}
export function localDefaults(s:Beat):LocalShot{
  return {place:Object.hasOwn(places,s.place)?s.place as keyof typeof places:'studio',
    action:s.action,prop:s.prop,mood:s.mood,scene:s.scene,title:s.title,left:s.left,right:s.right};
}
export function captionIndices(film:Film,shot:Beat){
  return film.captions.flatMap((c,i)=>Math.round(c.startMs*FPS/1000)<shot.from+shot.frames&&
    Math.round(c.endMs*FPS/1000)>shot.from?[i]:[]);
}
export function shownTime(frame:number){
  const cs=Math.round(frame*100/FPS);
  return String(Math.floor(cs/6000)).padStart(2,'0')+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');
}
