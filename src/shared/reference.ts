import type {Brief, Seconds, Board, Receipt, Movie} from './pixel.ts';

export const artNames = {pixel:'像素动画',science:'科普图解',lesson:'课件讲解',ink:'黑白手绘',clean:'简洁图文'} as const;
export const artNotes = {
  pixel:'像素角色在布景中演示操作，让道具承接讲解。',
  science:'深色空间和动态示意图，突出因果、运动与变化。',
  lesson:'明亮课件、分栏板书，按顺序呈现概念和例子。',
  ink:'浅色纸面、手绘线稿和注释，逐笔说明关系。',
  clean:'留白、短句和简洁图形，聚焦两个关键词。'
} as const;
export const storyNames = {story:'情境类比',contrast:'误区对照',steps:'分步讲解',action:'角色短剧'} as const;
export const storyNotes = {
  story:'从日常情境中的疑问切入，用一个熟悉的比喻解释原理，指出比喻的边界，结尾回到开场。',
  contrast:'先提出一个常见误解，让观众猜测，再用相同条件下的两种结果推翻误解，最后解释真正的原因。',
  steps:'先简短给出结论，按因果顺序一步步讲清做法，用一个例子验证，最后提炼判断方法。',
  action:'用两位角色遇到问题、尝试办法和验证结果的小故事来讲解。旁白串联角色的简短对话，保留真实原理。'
} as const;
export const traits={story:'讲法',pace:'镜头节奏',art:'画面风格'} as const;
export type Choice = Record<keyof typeof traits,boolean>;
export const allTraits:Choice={story:true,pace:true,art:true};
export type Art=keyof typeof artNames;
export type Structure=keyof typeof storyNames;
export type Rhythm={seconds:number;starts:number[]};
export type Profile=Rhythm & {structure:Structure;style:Art;accent?:string};
export type Snapshot={id:string;title:string;sourceVersion?:number;structure?:Structure;pace?:Rhythm;style?:Art;accent?:string};
export type Analysis={
  width:number;height:number;hasAudio:boolean;method:'cuts'|'speech'|'estimate'|'timeline';
  transcript:string;voiceNote:string;visualNote:string;storyNote:string;keyframes:number[];
  detected:Profile;
};
export type RefVideo={
  id:string;title:string;createdAt:string;updatedAt:string;revision:number;
  origin:'upload'|'movie'|'export';sourceId?:string;sourceVersion?:number;
  status:'queued'|'running'|'ready'|'failed';progress:number;message:string;
  profile?:Profile;analysis?:Analysis;customized?:boolean;
};
export type ReadyReference=RefVideo & {profile:Profile;analysis:Analysis;status:'ready'};
export type Draft={
  id:string;title:string;createdAt:string;updatedAt:string;revision:number;
  status:'queued'|'running'|'ready'|'failed';brief:Brief;model:string;message:string;usage:Receipt|null;board?:Board;
};
export type TrashKind='movie'|'reference'|'draft'|'export';
export type Removed={id:string;title:string;kind:TrashKind;deletedAt:string;version?:number;seconds?:number};
export type Exported={id:string;projectId:string;title:string;version:number;seconds:number;createdAt:string};
export type Library={references:RefVideo[];drafts:Draft[];removed:Removed[];exports:Exported[]};
export type Take=Movie & {version?:number;resumeLocal?:boolean};
export const maxBytes=512*1024*1024;
export const maxSeconds=1200;
export const fileFormats=['mp4','mov','m4v','webm','mkv'];
export const refPath=(id:string,asset:'poster'|'preview'|'strip')=>'/api/references/'+encodeURIComponent(id)+'/'+asset;
export const validId=(s:unknown):s is string=>typeof s==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(s);
export function objectOf(value:unknown,allowed:string[]){
  if (!value || typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k)))
    throw new Error('请检查提交的工作台参数');
  return value as Record<string,unknown>;
}
export function refTitle(value:unknown){
  if(typeof value!=='string'||!value.trim()||value.trim().length>100||/[\u0000-\u001f]/.test(value))
    throw new Error('参考片名需要 1 到 100 个字');
  return value.trim();
}
export function readRhythm(input:unknown):Rhythm {
  const {seconds,starts}=objectOf(input,['seconds','starts']);
  if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<.5||seconds>maxSeconds||
    !Array.isArray(starts)||!starts.length||starts.length>400||starts[0]!==0||
    starts.some((t,i)=>!Number.isFinite(t)||t<0||t>=seconds||(i>0&&t-starts[i-1]<.09)))
    throw new Error('分段应从 0 秒开始，按时间递增且不能超过原片');
  return {seconds,starts:starts.slice()};
}
export function readArt(v:unknown):Art {
  if(typeof v!=='string'||!Object.hasOwn(artNames,v))throw new Error('请重新选择画面风格');
  return v as Art;
}
export function readStory(v:unknown):Structure {
  if(typeof v!=='string'||!Object.hasOwn(storyNames,v))throw new Error('请选择支持的讲法');
  return v as Structure;
}
export function readAccent(v:unknown):string {
  if(typeof v!=='string'||!/^#[a-fA-F0-9]{6}$/.test(v))throw new Error('主题色格式不正确');
  return v.toLowerCase();
}
export function readChoices(v:unknown):Choice {
  const c=objectOf(v,Object.keys(traits));
  if(Object.keys(traits).some(k=>typeof c[k]!=='boolean'))throw new Error('请确认三个参考选项');
  return {story:!!c.story,pace:!!c.pace,art:!!c.art};
}
export function readSnapshot(input:unknown):Snapshot {
  const v=objectOf(input,['id','title','structure','style','accent','pace','sourceVersion']);
  if(v.sourceVersion!==undefined&&(typeof v.sourceVersion!=='number'||!Number.isSafeInteger(v.sourceVersion)||v.sourceVersion<1))throw new Error('参考片来源版本无效');
  if(!validId(v.id)||(!v.structure&&!v.style&&!v.pace)||(v.accent!==undefined&&!v.style))
    throw new Error('参考选项无效');
  return {id:v.id,title:refTitle(v.title),...(v.sourceVersion?{sourceVersion:v.sourceVersion}:{}),
    ...(v.structure!==undefined?{structure:readStory(v.structure)}:{}),
    ...(v.pace!==undefined?{pace:readRhythm(v.pace)}:{}),
    ...(v.style!==undefined?{style:readArt(v.style)}:{}),
    ...(v.accent!==undefined?{accent:readAccent(v.accent)}:{})};
}
export function selectTraits(ref:{id:string;title:string;profile:Profile;sourceVersion?:number},choices:Choice):Snapshot|undefined {
  const {story,pace,art}=readChoices(choices);
  if(!story&&!pace&&!art)return;
  const p=ref.profile;
  return readSnapshot({id:ref.id,title:ref.title,sourceVersion:ref.sourceVersion,...(story?{structure:p.structure}:{}),
    ...(pace?{pace:{seconds:p.seconds,starts:p.starts}}:{}),
    ...(art?{style:p.style,accent:p.accent}:{})});
}
export const sourceName=(r:{title:string;sourceVersion?:number})=>r.title+(r.sourceVersion?' · 第 '+r.sourceVersion+' 版':'');
export const traitLabels=(ref?:Snapshot)=>[ref?.structure&&traits.story,ref?.pace&&traits.pace,ref?.style&&traits.art].filter(Boolean).join('、');
export const standardCount=(seconds:Seconds)=>({20:6,30:6,45:8,60:10,75:12,90:14})[seconds];
export function planFor({seconds,reference,visual}:Pick<Brief,'seconds'|'reference'|'visual'>,actualCount?:number) {
  const pace=reference?.pace;
  const wanted=pace?Math.round(seconds*pace.starts.length/pace.seconds):standardCount(seconds);
  // Budget enough words per shot for natural Mandarin and fit a single bounded director response.
  const min=Math.max(5,Math.ceil(seconds/9)),max=Math.min(18,Math.floor(seconds/2.4));
  const count=actualCount??Math.min(max,Math.max(min,wanted));
  const weights=Array.from({length:count},(_,i)=>{
    if(!pace)return 1;
    const n=pace.starts.length;
    const index=n===count?i:Math.min(n-1,Math.floor((i+.5)*n/count));
    const duration=(pace.starts[index+1]??pace.seconds)-pace.starts[index];
    return Math.min(1.75,Math.max(.55,duration*n/pace.seconds));
  });
  const sum=weights.reduce((a,b)=>a+b);
  let start=0,acc=0;
  const frames=weights.map(w=>{acc+=w;const end=Math.round(acc/sum*seconds*30);const span=end-start;start=end;return span});
  return {count,frames,adjusted:wanted!==count,structure:reference?.structure??'steps',
    style:reference?.style??visual??'pixel',accent:reference?.accent};
}
export function retime(profile:Profile,count:number) {
  if(!Number.isInteger(count)||count<1||count>Math.min(400,Math.max(1,Math.floor(profile.seconds*2))))
    throw new Error('请选择合理的分段数量');
  return {...profile,starts:Array.from({length:count},(_,i)=>Math.round(i*profile.seconds/count*1000)/1000)};
}
