import {actions,moods,places,props,sceneNames,type Film} from '../../shared/pixel.ts';
import {captionIndices,layouts,type HybridJob,type LocalShot,type ShotEdit} from '../../shared/hybrid.ts';

// Only copy validated drawing data. Renderer inputs never contain caller-supplied URLs or paths.
export function object(value:unknown,allowed?:string[]){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype||
    (allowed&&Object.keys(value).some(key=>!allowed.includes(key))))throw new Error('混合制作参数无效');
  return value as Record<string,unknown>;
}
export function words(value:unknown,max:number,label:string,empty=false){
  if(typeof value!=='string'||value.length>max||(!empty&&!value.trim())||/[\u0000-\u0008\u000b-\u001f]/.test(value))
    throw new Error(label+'需填写 '+(empty?0:1)+' 到 '+max+' 个字符');
  return value;
}
function choice<T extends object>(value:unknown,options:T){
  if(typeof value!=='string'||!Object.hasOwn(options,value))throw new Error('不支持的画面选项');
  return value as keyof T;
}
function flag(value:unknown){
  if(typeof value!=='boolean')throw new Error('图层开关无效');
  return value;
}
export function integer(value:unknown,max:number,label:string,min=0){
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)throw new Error(label+'超出范围');
  return value;
}
function labels(v:Record<string,unknown>){
  return {title:words(v.title,40,'标题',true),left:words(v.left,36,'左侧文字',true),right:words(v.right,36,'右侧文字',true)};
}
export function readLocal(raw:unknown):LocalShot{
  const v=object(raw,['scene','action','prop','place','mood','title','left','right']);
  return {scene:choice(v.scene,sceneNames),action:choice(v.action,actions),prop:choice(v.prop,props),
    place:choice(v.place,places),mood:choice(v.mood,moods),...labels(v)};
}
export function readEdits(raw:unknown,film:Film,jobs:HybridJob[]):ShotEdit[]{
  if(!Array.isArray(raw)||raw.length!==film.shots.length)throw new Error('镜头数量与原片不符');
  return film.shots.map((shot,i)=>{
    const e=object(raw[i],['clipId','layout','fit','offset','span','board','number','captions','example','labels']);
    const layout=choice(e.layout,layouts);
    const clip=jobs.find(j=>j.id===e.clipId&&j.shot===i&&j.kind!=='export'&&j.status==='succeeded');
    if((e.clipId!==null||layout!=='original')&&!clip?.frames)throw new Error('第 '+(i+1)+' 镜素材不可用，请重新选择');
    const b=object(e.board,['visible','title','text']),n=object(e.number,['visible','text','from']);
    const c=object(e.captions,['visible','lines']),keys=captionIndices(film,shot).map(String);
    const lines=Object.fromEntries(Object.entries(object(c.lines,keys)).map(([key,line])=>[key,words(line,88,'字幕',true)]));
    const edit:ShotEdit={
      clipId:clip?.id??null,layout,fit:choice(e.fit,{contain:1,cover:1}),
      offset:integer(e.offset,(clip?.frames??1)-1,'素材入点'),
      board:{visible:flag(b.visible),title:words(b.title,40,'板书标题',true),text:words(b.text,96,'板书正文',true)},
      number:{visible:flag(n.visible),text:words(n.text,16,'数字',true),from:integer(n.from,shot.frames-1,'数字出现帧')},
      captions:{visible:flag(c.visible),lines}
    };
    if(e.span!==undefined){
      const span=object(e.span,['start','end']);
      const start=integer(span.start,shot.frames-1,'替换起点');
      edit.span={start,end:integer(span.end,shot.frames,'替换终点',start+1)};
    }
    if(e.example!==undefined){
      const d=film.demonstrations?.[i];
      if(!d||!('claim' in d))throw new Error('仅页码示例支持修改这组数字');
      const x=object(e.example,['claim','last']);
      edit.example={claim:integer(x.claim,9999,'回答页码',1),last:integer(x.last,9999,'末页',1)};
    }
    if(e.labels!==undefined)edit.labels=labels(object(e.labels,['title','left','right']));
    return edit;
  });
}
