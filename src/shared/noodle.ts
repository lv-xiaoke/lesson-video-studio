import type {Beat,Board,Shot} from './pixel.ts';

// The order ticket belongs to the story. All six shots share it, including the kitchen.
export const ingredients=['香菜','葱花','辣椒'] as const;
export const soups=['牛肉面','鸡蛋面'] as const;
export const cueSheet=[
  ['order','雨夜点单','rain','dog','point','shake','hook','point','book','curious'],
  ['save','记下忌口','rain','bot','write','stamp','store','write','note','focus'],
  ['return','第二天，老样子','sun','dog','wave','tap','search','inspect','book','happy'],
  ['stop','后厨急停','kitchen','bot','brake','dash','discover','press','leaf','surprise'],
  ['serve','端面上桌','sun','dog','carry','slide','chat','give','cup','surprise'],
  ['taste','听懂了老样子','sun','narrator','slurp','bite','wrap','jump','heart','happy'],
] as const;
type Row=(typeof cueSheet)[number];
export type Stage={
  beat:Row[0];set:Row[2];speaker:Row[3];move:Row[4]|Row[5];
  garnish:typeof ingredients[number];soup:typeof soups[number];
};
// Use the same pose for the in-app still and for the exported contact sheet.
const poses:Record<Stage['beat'],number>={order:.49,save:.77,return:.315,stop:.474,serve:.57,taste:.367};
export function storyFrame(shot:Beat){
  if(!shot.stage)return Math.min(shot.reveal+10,shot.frames-5);
  return Math.round((shot.frames-1)*poses[shot.stage.beat]);
}
export const cast={dog:'小狗',bot:'机器人',narrator:'旁白'} as const;
export const locations={rain:'雨夜面馆',sun:'晴天面馆',kitchen:'后厨'} as const;
export const storyIdea='为什么 AI Agent 需要记忆？小狗点牛肉面不要香菜。第二天它只说了“老样子”，机器人就知道该怎么做。';

function obj(input:unknown,keys:string[]){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))
    throw new Error('面馆分镜格式不正确');
  return input as Record<string,unknown>;
}
function pick<T extends string>(allowed:readonly T[],x:unknown):T{
  if(typeof x!=='string'||!allowed.includes(x as T))throw new Error('面馆分镜的食材、动作或运镜不在素材范围内');
  return x as T;
}
export function storyTicket(prompt:string){
  return {garnish:ingredients.find(k=>prompt.includes(k))??'香菜',soup:soups.find(k=>prompt.includes(k))??'牛肉面'};
}

// Never accept markup, file paths, generated code or foreign URLs as assets.
export function directNoodles(value:unknown,prompt?:string):Board{
  const raw=obj(value,['garnish','soup','shots']);
  const garnish=pick(ingredients,raw.garnish),soup=pick(soups,raw.soup);
  if(prompt!==undefined){
    const ticket=storyTicket(prompt);
    if(ticket.garnish!==garnish||ticket.soup!==soup)throw new Error('分镜中的订单与创作要求不符');
  }
  if(!Array.isArray(raw.shots)||raw.shots.length!==cueSheet.length)throw new Error('面馆短剧需要六个连续分镜');
  const shots=raw.shots.map((entry,i):Shot=>{
    const [beat,title,set,speaker,a,b,scene,action,prop,mood]=cueSheet[i];
    const part=obj(entry,['beat','camera','line','move']);
    const {line}=part;
    if(part.beat!==beat||typeof line!=='string'||/[<>\u0000-\u001f]/u.test(line)||
      line.trim().length<3||line.length>(i===5?25:18))throw new Error('请核对第 '+(i+1)+' 镜台词和表演顺序');
    const camera=pick(['wide','push','close','follow'] as const,part.camera);
    const move=pick([a,b],part.move);
    return {scene,title,camera,action,prop,mood,place:set,left:locations[set],right:cast[speaker],
      lines:[line.trim()],stage:{beat,set,speaker,move,garnish,soup}};
  });
  const lines=shots.map(s=>s.lines[0]);
  for(const i of [0,3]){
    const avoid=new RegExp('(?:不|免|别|去|忌|无)[^，。！？、；]{0,5}'+garnish);
    if(!avoid.test(lines[i]))throw new Error('点餐和拦菜台词需要明确说出不加'+garnish);
  }
  if(!lines[0].includes(soup)||!lines[2].includes('老样子')||!lines[5].includes('记忆')||
    lines.some(line=>ingredients.some(s=>garnish!==s&&line.includes(s))))
    throw new Error('面馆剧情未完整交代订单、老样子和记忆');
  return {title:'为什么 AI Agent 需要记忆 · 面馆篇',summary:'小狗只说了一句“老样子”。机器人还记得，这碗'+soup+'不加'+garnish+'。',shots};
}

// Reconstruct a safe manifest from cached data instead of trusting local paths or scene names.
export function readNoodles(value:unknown):Board {
  const b=obj(value,['title','summary','shots']);
  if(!Array.isArray(b.shots)||b.shots.length!==6)throw new Error('面馆分镜不完整');
  const input=b.shots.map((v,i)=>{
    const shot=obj(v,['scene','title','camera','action','prop','mood','place','left','right','lines','stage']);
    const stage=obj(shot.stage,['beat','set','speaker','move','garnish','soup']);
    if(stage.set!==cueSheet[i][2]||stage.speaker!==cueSheet[i][3]||!Array.isArray(shot.lines)||shot.lines.length!==1)
      throw new Error('面馆分镜的场地或对白发生变化');
    return {garnish:stage.garnish,soup:stage.soup,beat:stage.beat,camera:shot.camera,move:stage.move,line:shot.lines[0]};
  });
  const {garnish,soup}=input[0];
  if(input.some(s=>s.garnish!==garnish||s.soup!==soup))throw new Error('跨镜头订单不一致');
  return directNoodles({garnish,soup,shots:input.map(({beat,camera,move,line})=>({beat,camera,move,line}))});
}
