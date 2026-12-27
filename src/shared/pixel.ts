import {readSpeech,type LocalProvider,type LocalSpeech} from './local-speech.ts';
import {readNoodles,type Stage} from './noodle.ts';
import {readSnapshot,readArt,standardCount,planFor,type Snapshot,type Art,type Rhythm} from './reference.ts';
import {graphicNames,type Graphic} from './diagrams.ts';
import type {Demonstration} from './demonstration.ts';
export const FPS = 30;
export const durations = [30, 45, 60, 75, 90] as const;
export type Seconds = (typeof durations)[number] | 20;
export type Engine = 'deerflow' | 'deepseek';
export const sceneNames = {
  hook:'问题登场', chat:'角色对话', inspect:'特写观察', store:'归档入库',
  route:'传送实验', compare:'左右对照', search:'查找筛选', map:'步骤演示',
  discover:'揭晓答案', wrap:'回顾收束',
} as const;
export const places = {studio:'书房',lab:'实验室',garden:'户外',library:'资料室',city:'街区',sky:'观星台',classroom:'教室',server:'机房'} as const;
export const props = {
  note:'便签', book:'书本', file:'档案', key:'钥匙', target:'目标', clock:'时钟',
  chat:'对话', gear:'齿轮', box:'包裹', cup:'杯子', chip:'芯片', heart:'爱心',
  star:'星星', code:'代码', bulb:'灯泡', leaf:'树叶', boat:'小船', lock:'锁',
  mail:'信件', calendar:'日历', map:'地图', robot:'机器人', check:'对勾', coin:'金币',
  globe:'地球',sun:'太阳',cloud:'云朵',drop:'水滴',battery:'电池',magnet:'磁铁',rack:'服务器',lens:'放大镜'
} as const;
export const actions = {walk:'走近',write:'书写',inspect:'观察',press:'按下',give:'递交',jump:'跳起',point:'指向'} as const;
export const moods = {curious:'好奇',happy:'开心',focus:'专注',surprise:'惊讶'} as const;
export const cameras = {wide:'全景',push:'推进',close:'近景',follow:'跟随'} as const;
export type Shot = {
  scene:keyof typeof sceneNames; camera:keyof typeof cameras; place:keyof typeof places|Stage['set'];
  action:keyof typeof actions; mood:keyof typeof moods; prop:keyof typeof props;
  title:string; left:string; right:string; graphic?:Graphic; manualVisual?:true; lines:[string,string]|[string]; stage?:Stage;
};
export type Brief = {prompt:string;seconds:Seconds;engine:Engine;voiceId?:string;polish?:boolean;speech?:LocalSpeech;story?:'noodle';reference?:Snapshot;visual?:Art};
export type Board = {title:string;summary:string;shots:Shot[]};
export type Beat = Shot & {from:number;frames:number;first:number;second:number;hit:number;reveal:number;lip?:number[]};
export type Subtitle = {text:string;startMs:number;endMs:number;timestampMs:null;confidence:null};
export type Film = {title:string;summary:string;frames:number;shots:Beat[];captions:Subtitle[];demonstrations?:(Demonstration|null)[];speechStarts?:number[];visual?:Art;accent?:string};
export type Phase = 'queued'|'plan'|'voice'|'cut'|'render'|'check'|'ready';
export type Status = 'queued'|'running'|'succeeded'|'failed';
export type Receipt = {promptTokens:number;completionTokens:number};
export type Movie = {
  id:string;sourceId?:string;draftId?:string;draftRevision?:number;version?:number;brief:Brief;model:string;voiceName:string;createdAt:string;updatedAt:string;
  status:Status;phase:Phase;progress:number;message:string;title:string;usage:Receipt|null;
};
export type Report = {frames:number;seconds:number;width:number;height:number;sampleRate:number;
  bytes:number;blackFrames:number;voiceCount:number;sceneCount:number;speed:number;
  segments?:number;segmentStarts?:number[];listening?:{checked:number;retakes:number;replaced:number;reviewLines:number[]}};
export type Detail = Movie & {versions?:{id:string;version?:number;status:Status;provider:LocalProvider}[];board?:Board;film?:Film;report?:Report;hasReply?:boolean;hasEdit?:boolean};
export type HomeInfo = {movies:(Movie&{resumeLocal?:boolean})[];voices:{id:string;name:string}[];model:string;configured:boolean};
export const shotCount=standardCount;
export const clock=(seconds:number)=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':');

export const textWidth=(s:string)=>Array.from(s).reduce((n,c)=>n+(/[A-Z]/.test(c)?.73:/[ -~]/.test(c)?.55:1),0);
function captionWords(input:unknown,index:number,whole:boolean){
  const text=words(input,whole?88:52,'第 '+index+' 镜口播');
  // A long draft may still be shortened by the pacing editor before synthesis.
  if(textWidth(text)>(whole?76:32))throw new Error('第 '+index+' 镜旁白超出安全字幕宽度');
  return text;
}
function record(value:unknown, fields:string[]) {
  if (!value || Array.isArray(value) || typeof value !== 'object' ||
      Object.keys(value).some(k=>!fields.includes(k))) throw new Error('存在未支持的制片参数');
  return value as Record<string,unknown>;
}
function words(x:unknown,n:number,label:string){
  if(typeof x!=='string'||!x.trim()||Array.from(x.trim()).length>n||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(x))
    throw new Error(label+'需要 1 到 '+n+' 个字');
  return x.trim().replace(/\s+/g,' ');
}
function choice<T extends object>(v:unknown,options:T,label:string){
  if(typeof v!=='string'||!Object.hasOwn(options,v))throw new Error('分镜中有未支持的'+label);
  return v as keyof T;
}
export function readBrief(input:unknown):Brief {
  const b=record(input,['prompt','seconds','engine','voiceId','polish','story','speech','reference','visual']);
  const prompt=words(b.prompt,500,'视频要求');
  const seconds=b.seconds===undefined?75:b.seconds;
  if(b.story!==undefined&&b.story!=='noodle')throw new Error('未知剧情类型');
  if(b.story==='noodle'?(seconds!==20||b.polish===true):!durations.some(d=>d===seconds))throw new Error('请选择支持的视频时长');
  const engine=b.engine===undefined?'deerflow':b.engine;
  if(engine!=='deerflow'&&engine!=='deepseek')throw new Error('未知导演引擎');
  if(b.voiceId!==undefined&&(typeof b.voiceId!=='string'||!/^[\w-]{1,96}$/.test(b.voiceId)))throw new Error('请选择音色库中的音色');
  if(b.polish!==undefined&&typeof b.polish!=='boolean')throw new Error('自动精简设置无效');
  const speech=b.speech===undefined?undefined:readSpeech(b.speech);
  if(speech&&(speech.speed<.85||speech.speed>1.15))throw new Error('固定时长短片支持 0.85～1.15 倍语速');
  if(b.story&&(b.reference!==undefined||b.visual!==undefined))throw new Error('固定面馆短剧不能更换分镜或画风');
  const reference=b.reference===undefined?undefined:readSnapshot(b.reference);
  const visual=b.visual===undefined?undefined:readArt(b.visual);
  return {prompt,seconds:seconds as Seconds,engine,...(reference?{reference}:{}),...(visual&&!reference?.style&&visual!=='pixel'?{visual}:{}),...(speech?{speech}:{}),...(b.story==='noodle'?{story:'noodle' as const}:{}),...(b.voiceId?{voiceId:b.voiceId}:{}),...(b.polish?{polish:true}:{})};
}
export function sameSource(a:unknown,b:unknown){
  return JSON.stringify({...readBrief(a),polish:undefined})===JSON.stringify({...readBrief(b),polish:undefined});
}
// A local redub can reuse the script, but never the original model's audio settings.
export function sameScript(a:Brief,b:Brief){
  return sameSource({...a,speech:undefined},{...b,speech:undefined});
}
export function groupTakes<T extends {brief:Brief}>(movies:T[]):T[][]{
  const byKey=new Map<string,T[]>();
  for(const movie of movies){
    const key=JSON.stringify({...readBrief(movie.brief),polish:undefined,speech:undefined});
    const group=byKey.get(key);
    if(group)group.push(movie);
    else byKey.set(key,[movie]);
  }
  return [...byKey.values()];
}

export function readBoard(input:unknown,seconds:Seconds,pace?:Rhythm):Board {
  if(seconds===20)return readNoodles(input);
  const b=record(input,['title','summary','shots']);
  const target=pace?planFor({seconds,reference:{id:'',title:'',pace}}).count:shotCount(seconds);
  const tolerance=pace?0:1;
  if(!Array.isArray(b.shots)||b.shots.length<target-tolerance||b.shots.length>target+tolerance)
    throw new Error('分镜数量不适合目标时长，已停在写稿阶段');
  const shots=b.shots.map((raw,i):Shot=>{
    const s=record(raw,['title','scene','place','camera','prop','action','mood','left','right','lines','graphic','manualVisual']);
    if(s.manualVisual!==undefined&&s.manualVisual!==true)throw new Error('画面模式无效');
    if(!Array.isArray(s.lines)||(s.lines.length!==1&&s.lines.length!==2))throw new Error('第 '+(i+1)+' 镜需要一段口播或两条连读字幕');
    const whole=s.lines.length===1;
    const lines=s.lines.map(l=>captionWords(l,i+1,whole)) as Shot['lines'];
    if(lines.some(line=>/[<>]/.test(line)||!/[a-zA-Z0-9\u3400-\u9fff]/.test(line)))throw new Error('口播格式无效');
    return {scene:choice(s.scene,sceneNames,'场景'),place:choice(s.place,places,'布景'),
      camera:choice(s.camera,cameras,'景别'),mood:choice(s.mood,moods,'表情'),
      action:choice(s.action,actions,'动作'),prop:choice(s.prop,props,'道具'),
      ...(s.manualVisual?{manualVisual:true as const}:{}),
      ...(s.graphic===undefined?{}:{graphic:choice(s.graphic,graphicNames,'图解')}),
      title:words(s.title,16,'镜头标题'),left:words(s.left,11,'第一画面短语'),right:words(s.right,11,'第二画面短语'),lines};
  });
  if(shots[0].scene!=='hook'||shots.at(-1)?.scene!=='wrap'||new Set(shots.map(s=>s.scene)).size<5)
    throw new Error('分镜缺少开场、结尾或场景变化');
  return {title:words(b.title,36,'片名'),summary:words(b.summary,150,'一句话梗概'),shots};
}
