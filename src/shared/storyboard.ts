import {planDemonstrations} from './demonstration.ts';
import {FPS,textWidth,readBoard,type Film,type Shot,type Board,type Brief} from './pixel.ts';
import {planFor,type Structure} from './reference.ts';
export const examples=['为什么网页第二次打开会更快？','为什么天黑了，路灯就会自己亮？','AI 助手怎么记住我的偏好？','二分查找为什么这么快？'];
const lessons=[
  {prop:'网页和本地文件夹',start:['同一个网页，刚才还在转圈，怎么再打开就快了？','是第二次打开时，网速突然变快了吗？','网页再打开得快，有时是浏览器用上了缓存。','小狗打开网页等了半天，再点一次，图片马上出现了。'],
  lines:['第一次打开，浏览器需要向服务器请求网页资源。','有些图片和样式文件可以在本地留一份。','这份能反复使用的副本，就是浏览器缓存。','它就像提前把常用的书放在手边。','下次打开网页，浏览器会先检查能否复用副本。','没有缓存时，图片往往需要重新下载。','缓存仍然有效时，就能直接读取本地图片。','这样既能减少传输，又省下了等待时间。','副本过期了，浏览器可能先问服务器有没有更新。','如果内容变了，就要重新取回新版本。','并非所有资源都能缓存，具体取决于网站设置。','实际速度也会受网络和设备影响。'],
  end:'再打开变快，可能只是少跑了几趟网络请求。'},
  {prop:'路灯和光线传感器',start:['天刚暗下来，路灯怎么就自己亮了？','路灯每天都在同一分钟亮起来吗？','有些路灯会根据周围的亮度自动开关。','小狗刚走到街角，整排路灯突然亮了。'],
  lines:['以带光控开关的路灯为例，灯旁装着光线传感器。','它会把周围的明暗变化转换成电信号。','控制器根据这个信号判断天色有多暗。','像用一把尺子，给亮度划出一条界线。','当亮度持续低于设定值，控制器就接通照明。','阳光充足时，灯通常保持关闭。','傍晚越来越暗，灯才会亮起来。','有些开关加了延迟，短暂的阴影不会立刻开灯。','清晨天亮后，控制器会让灯熄灭。','开灯和关灯的亮度门槛也可以不同。','这样在光线反复变化时，灯就不容易闪烁。','也有路灯采用定时或集中控制。'],
  end:'所以，这盏路灯会看周围有多暗，再决定开不开。'},
  {prop:'订单和偏好便签',start:['只说过一次不要辣，AI 助手下次怎么还记得？','聊过的话，AI 都会一直记住吗？','有些 AI 助手可以保存偏好，在需要时再取出来。','小狗说老样子，AI 助手就把辣椒拿开了。'],
  lines:['比如你第一次点餐，告诉助手不要辣。','在允许保存偏好的情况下，它可以记下这件事。','这条记录可以保存在对话之外。','就像给自己的菜单夹了一张便签。','再次点餐时，系统查找和点餐有关的内容。','没有读到偏好时，助手还需要跟你确认。','读到偏好时，就可以按你的口味推荐。','这一步把相关信息放进了当前请求。','如果你改了口味，旧偏好也需要更新。','本次明确提出的要求应该优先考虑。','不同助手保存和使用信息的方式会有差异。','敏感信息不应随意长期保存。'],
  end:'下回能接着聊，关键在于需要的信息有没有被取出来。'},
  {prop:'有序数字和查找区间',start:['在一排有序的号码里，找一个数要挨个看吗？','每次跳过一半，会不会漏掉要找的数？','二分查找能在有序数据里反复缩小查找范围。','小狗翻开号码簿，第一次就翻到了中间。'],
  lines:['把一到十五按从小到大的顺序排好。','我们的目标是找到十一。','先看中间的八，十一比八大。','既然已经排过序，左边的数也不会是十一。','接下来，只需要考虑九到十五。','直接从头找，往往要经过许多无关数字。','再看中间的十二，十一比十二小。','于是只剩下九、十和十一。','看过十以后，再看右侧的十一就找到了。','如果范围变空还没有命中，目标就不在其中。','要点是每次比较都能排除大约一半。','如果数据没有排好序，就不能直接这样排除。'],
  end:'二分查找能排除一半，前提是数据有序。'}
]
const sequences={story:[0,1,3,2,4,5,6,7,8,9,10,11],contrast:[0,1,2,5,6,4,7,8,9,10,11,3],steps:[0,1,2,4,5,6,7,8,9,10,11,3],action:[0,1,3,4,6,2,5,7,8,9,10,11]}
const variants=['story','contrast','steps','action']
  const tails=[
    ['比如两篇文章可以共用同一张网站标志。','页面内容变了，这张标志也可能继续复用。'],
    ['如果传感器被挡住，判断就可能出现偏差。','检查它周围的光照，就能缩小排查范围。'],
    ['你也可以直接问助手，它参考了哪一条偏好。','不再适用的记录，应允许你修改或移除。'],
    ['想找别的数字，也可以从中间重新比较。','每次只选保留下来的那一半继续查找。']
  ]
  const labels=[
    ['首次请求','留个副本','认识缓存','手边的书','核对副本','重新下载','本地读取','省去等待','副本过期','内容更新','缓存条件','影响速度','共用图片','继续复用'],
    ['找到传感器','感知光线','判断明暗','划定界线','接通照明','阳光充足','傍晚亮灯','短暂遮挡','早晨熄灯','不同门槛','避免闪烁','其他方案','遮挡误差','检查光照'],
    ['第一次点餐','保存偏好','存到对话外','偏好便签','再次点餐','重新确认','按口味推荐','带入请求','更新偏好','本次要求','系统差异','谨慎保存','查看依据','移除旧记录'],
    ['排好数字','目标十一','比较中间值','排除左半','保留右半','逐个查找','比较十二','缩小范围','找到十一','未命中','每次减半','有序前提','换个数字','继续查找']
  ]
  const priority=[
    [1,6,0,2,4,3,5,7,8,9,10,11,12,13],
    [0,4,2,1,6,5,7,3,8,9,10,11,12,13],
    [1,6,0,4,2,5,3,7,8,9,10,11,12,13],
    [0,10,1,2,4,6,8,3,7,5,9,11,12,13]
  ]


const extra=[
  ['还有些网站会给资源换一个新名字，确保你能及时读到更新。','清空缓存以后，第一次访问通常又要重新获取这些文件。'],
  ['要是路灯在大白天也亮着，就可以留意传感器有没有被挡住。','夜间照明还能结合道路上是否有行人来控制亮度。'],
  ['比如这次是替朋友点餐，你可以明确告诉它这份要辣。','保存前要看清提示，定期查看哪些信息依然有用。'],
  ['每次排除的范围都不能包含可能的答案，这一点尤其重要。','如果有多个相同的值，找到其中一个之后也可以继续寻找边界。']
];
const sceneOrder:Shot['scene'][]=['hook','route','store','inspect','search','compare','discover','map','chat','route','inspect','discover','chat','store','map','compare','search','wrap'];
const terms=[
  ['浏览器','服务器','重新获取','使用副本'],['传感器','路灯','环境变暗','自动点亮'],
  ['助手','偏好记录','第一次点餐','下次使用'],['有序数字','目标十一','比较中间值','缩小范围']
];
const props:Shot['prop'][][]=[
  ['code','rack','file','book','lens','clock','cloud','rack'],['sun','bulb','battery','clock','lens','bulb'],
  ['robot','note','book','file','chat','check'],['target','lens','code','map','key','check']
];
const generic=['提出问题','解释原理','给出例子','验证结果','前后对照','拆解步骤','说明条件','观察变化','补充细节','判断方法','注意事项','实际应用','换个角度','再次核对','延伸思考','解释原因','关键结论'];
const opening: Record<Structure,string>={steps:'先说结论',story:'情境引入',contrast:'提出猜想',action:'角色遇阻'};
const length=(s:string)=>Array.from(s.replace(/[\p{P}\s]/gu,'')).length;

function webLabels(title:string,line:string){
  if(title==='回顾要点')return ['检查有效期','复用副本'];
  if(/首次请求|第一次打开/.test(title+line))return ['向服务器请求','取回资源'];
  if(/留个副本|本地留|浏览器缓存/.test(title+line))return ['可以缓存','保存副本'];
  if(/过期|更新/.test(title+line))return ['询问服务器','检查更新'];
  if(/直接读|复用|核对/.test(title+line))return ['缓存有效','本地读取'];
  if(/重新下载/.test(title+line))return ['没有缓存','再次请求'];
  return ['首次打开','再次访问'];
}

// This is an offline, editable starting point. Only the named lessons contain written narration.
export function offlineBoard(brief:Brief):Board{
  const {count,structure,style}=planFor(brief);
  const found=examples.indexOf(brief.prompt),sample=lessons[found];
  const fallback=brief.prompt.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const captions:string[]=[];
  const headings:string[]=[];
  const subject=sample?terms[found]:['引入','理解','变化前','变化后'];
  if(sample){
    const start=sample.start[variants.indexOf(structure)];
    const all=[...sample.lines,...tails[found],...extra[found]];
    const order=found===3?[0,1,5,2,3,4,6,7,8,9,10,11,12,13]:[...sequences[structure],12,13];
    let total=length(start+sample.end),take=0;
    const goal=Math.min(brief.seconds*3.85,count*33);
    while(take<priority[found].length&&(total<goal||take<count-2)){
      total+=length(all[priority[found][take++]]);
    }
    const chosen=order.filter(i=>priority[found].slice(0,take).includes(i));
    for(let i=14;i<16&&(total<goal||chosen.length<count-2);i++){chosen.push(i);total+=length(all[i])}
    const list=[start,...chosen.map(i=>all[i]),sample.end];
    const names=[opening[structure],...chosen.map(i=>labels[found][i]||'补充说明'),'回顾要点'];
    while(list.length>count){
      let min=Infinity,k=0;
      for(let j=0;j<list.length-1;j++){
        const cost=length(list[j]+list[j+1])+(j===0||j===list.length-2?4:0);
        if(cost<min){min=cost;k=j}
      }
      list.splice(k,2,list[k]+list[k+1]);names.splice(k+1,1);
    }
    while(list.length<count){
      const i=list.findIndex(s=>Array.from(s).length===Math.max(...list.map(v=>Array.from(v).length)));
      const split=Math.ceil(list[i].length*.5);
      list.splice(i,1,list[i].slice(0,split),list[i].slice(split));names.splice(i+1,0,'再看细节');
    }
    // Short, rapid cuts still share contiguous narration. Do not force an extra sentence for each cut.
    if(list.some(v=>length(v)>44)||length(list.join(''))>brief.seconds*4.38){
      const joined=list.join('');
      const budget=Math.round(brief.seconds*4.05);
      let content=joined;
      if(length(content)>budget){
        const extracted=[...order.filter(i=>priority[found].slice(0,Math.max(3,Math.round((budget-length(start+sample.end))/18))).includes(i))];
        content=[start,...extracted.map(i=>all[i]),sample.end].join('');
      }
      const units=Array.from(new Intl.Segmenter('zh',{granularity:'word'}).segment(content),v=>v.segment);
      for(let i=0;i<count;i++){
        const target=units.join('').length/(count-i);
        let text='';
        while(units.length&&(i===count-1||text.length<target-.45||/^[，。！？]/.test(units[0])))text+=units.shift();
        list[i]=text;
      }
    }
    captions.push(...list);headings.push(...names);
  }
  const shots=Array.from({length:count},(_,i):Shot=>{
    const end=i===count-1;
    const scene=end?'wrap':sceneOrder[i];
    const line=captions[i]??(fallback.length>1?fallback[i+1]||'':'');
    const title=headings[i]||(end?'回顾要点':i?generic[i]:opening[structure]);
    const keywords=labels[found]??[];
    const options=props[found]??(['bulb','book','lens','note','file'] as const);
    const isWeb=found===0;
    const place=found===1?'city':isWeb&&i%3===1?'server':(['studio','lab','classroom','library','garden'] as const)[i%5];
    const [point,detail]=found===0?webLabels(title,line):[undefined,undefined];
    return {title,scene,place,camera:(['wide','follow','close','push'] as const)[i%4],
      prop:options[i%options.length],action:(['point','walk','give','inspect','press','write','jump'] as const)[i%7],
      mood:end?'happy':i===0?'curious':'focus',left:point?point:end?subject[2]:i===0?subject[0]:keywords.includes(title)?title:subject[0],
      right:detail?detail:end?subject[3]:i===0?subject[1]:keywords[(keywords.indexOf(title)+1)%keywords.length]||subject[1],
      lines:[line],...(style==='pixel'&&i===3&&sample&&found!==2?{graphic:found===0?'cache' as const:found===1?'sensor' as const:'lookup' as const}:{})};
  });
  return {title:Array.from(fallback[0]||brief.prompt).slice(0,36).join(''),summary:sample?.end??Array.from(brief.prompt).slice(0,120).join(''),shots};
}

export function readEditable(input:unknown,brief:Brief):Board{
  // Only drafts may contain an unfinished voice line. Final approval uses strict readBoard again.
  if(!input||typeof input!=='object'||!('shots' in input)||!Array.isArray(input.shots)||input.shots.length>18)
    throw new Error('草稿分镜不完整');
  const blanks=new Set<number>();
  const shots=input.shots.map((s,i)=>{
    if(s&&Array.isArray(s.lines)&&s.lines.length===1&&typeof s.lines[0]==='string'&&!s.lines[0].trim()){
      blanks.add(i);return {...s,lines:['待填写']};
    }
    return s;
  });
  const result=readBoard({...input,shots},brief.seconds,brief.reference?.pace);
  blanks.forEach(i=>{result.shots[i].lines=['']});
  return result;
}
export function previewFilm(board:Board,brief:Brief):Film{
  const {frames,style,accent}=planFor(brief,board.shots.length);
  const captions:Film['captions']=[];
  let from=0;
  const shots=board.shots.map((s,i)=>{
    const span=frames[i],second=Math.round(span*.51);
    const words=Array.from(new Intl.Segmenter('zh',{granularity:'word'}).segment(s.lines.join('')),v=>v.segment);
    const parts:string[]=[];
    let line='';
    for(const word of words){
      if(line&&textWidth(line+word)>16){parts.push(line);line=''}
      line+=word;
    }
    if(line)parts.push(line);
    parts.forEach((text,k)=>captions.push({text,startMs:(from+span*k/parts.length)*1000/FPS,
      endMs:(from+span*(k+1)/parts.length)*1000/FPS,timestampMs:null,confidence:null}));
    const shot={...s,from,frames:span,first:2,second,hit:Math.max(6,Math.round(span*.26)),reveal:Math.round(span*.73)};
    from+=span;return shot;
  });
  const film:Film={title:board.title,summary:board.summary,frames:from,shots,captions,visual:style,accent};
  film.demonstrations=planDemonstrations(film);
  return film;
}
