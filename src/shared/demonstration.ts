import {FPS,type Beat,type Film,type Subtitle} from './pixel.ts';

// Derived after layout. Offsets are local to each shot. Saved films without cues
// continue to render as originally edited. Drafts never accept drawing code.
type Cues={first:number;second:number;finish:number};
type PageExample={claim:number;last:number;source:'AI'|'回答'};
export type PageDemo=Cues&PageExample&{kind:'pages'|'reverse'|'fill'|'predict'|'bounds'|'verify'};
export type QuantityDemo=Cues&{kind:'quantity';values:[number,number];unit:string;labels:[string,string]};
export type StepDemo={kind:'sequence';steps:{text:string;at:number}[]};
export type TransferDemo=Cues&{kind:'transfer';from:string;to:string;item:string;verb:string;blocked:boolean};
export type Demonstration=PageDemo|QuantityDemo|StepDemo|TransferDemo;
const words=(s:string)=>s.normalize('NFKC').replace(/[\s，。；、！：？“”「」,;!?:]/g,'');
const digits='零一二三四五六七八九';
const numberPattern='(?:[0-9]+|[〇零一二两三四五六七八九十百千]+)';

// Refuse ambiguous forms such as 一千二 instead of guessing the missing unit.
function integer(input:string):number|undefined{
  const s=input.replace(/两/g,'二').replace(/〇/g,'零');
  if(/^\d{1,4}$/.test(s))return Number(s);
  if(/^[零一二三四五六七八九]{1,4}$/.test(s))return Number([...s].map(d=>digits.indexOf(d)).join(''));
  let total=0,previous=10000,pending=0,zero=false;
  for(const ch of s){
    const d=digits.indexOf(ch);
    if(d>=0){
      if(pending||(!d&&(!total||zero)))return;
      if(d)pending=d;else zero=true;
      continue;
    }
    const unit=({十:10,百:100,千:1000} as Record<string,number>)[ch];
    if(!unit||unit>=previous||(!pending&&(unit!==10||total)))return;
    total+=(pending||1)*unit;previous=unit;pending=0;zero=false;
  }
  if((zero&&!pending)||(pending&&previous>10&&!zero))return;
  return total+pending;
}

// Exists only between the local speech check and timeline planning. No speech
// tokens or raw recognition results are sent to the player.
export type CueTiming=Map<Subtitle,(prefix:string)=>number|undefined>;
function timeline(shot:Beat,captions:Subtitle[],timing?:CueTiming){
  const local=captions.filter(c=>Math.round(c.startMs*FPS/1000)>=shot.from&&Math.round(c.startMs*FPS/1000)<shot.from+shot.frames);
  const text=local.map(c=>words(c.text)).join('');
  // Interpolate inside the recorded caption instead of revealing its last word
  // when the sentence starts. The muted editor uses the same code with estimates.
  const at=(match:RegExp|string,fallback:number,after=0)=>{
    const tail=text.slice(after);
    const offset=typeof match==='string'?tail.indexOf(words(match)):tail.search(match);
    let index=offset<0?-1:after+offset;
    if(index>=0)for(const cue of local){
      const len=words(cue.text).length;
      if(index<len){
        const exact=timing?.get(cue)?.(words(cue.text).slice(0,index));
        if(exact!==undefined&&Number.isFinite(exact)&&exact>=shot.from&&exact<shot.from+shot.frames)return exact-shot.from;
        const ms=cue.startMs+(cue.endMs-cue.startMs)*index/len;
        return Math.max(0,Math.round(ms*FPS/1000)-shot.from);
      }
      index-=len;
    }
    return Math.round(fallback*shot.frames);
  };
  // Leave space for the final state, even if speech is very fast.
  const cues=(a:number,b:number,c:number):Cues=>{
    const pad=Math.min(12,Math.max(1,Math.floor(shot.frames/6))),end=shot.frames-pad;
    const first=Math.max(0,Math.min(end-2*pad,a));
    const second=Math.max(first+pad,Math.min(end-pad,b));
    return {first,second,finish:Math.max(second+pad,Math.min(end,c))};
  };
  return {at,cues,text};
}
type Clock=ReturnType<typeof timeline>;

const pageClaim=new RegExp('第('+numberPattern+')页','g');
const pageLimit=new RegExp('(?:一共|总共|全书|共计|总计|仅有|只有|总页数|共|末页(?:是|为)?|最后一页(?:是|为))'+
  '(?:也?只有|仅有|是|为|有|才)?(?:第)?('+numberPattern+')页','g');

function pages(text:string){
  const totals=[...text.matchAll(pageLimit)];
  const claims=[...text.matchAll(pageClaim)].filter(m=>!totals.some(t=>m.index>=t.index&&m.index<t.index+t[0].length));
  if(claims.length!==1||totals.length!==1||/另一本|第二本|不同版|分别|未满|不止|至少|超过|多达|约有|大约/.test(text))return;
  const claim=integer(claims[0][1]),last=integer(totals[0][1]);
  if(!claim||!last||!/(说|回答|报出|答|标注|写着|给出|指出|引用|页码|声称|AI|模型)/i.test(text))return;
  const source:PageExample['source']=/AI|模型|助手|机器人/i.test(text)?'AI':'回答';
  return {claim,last,source,claimText:claims[0][0],lastText:totals[0][1]+'页',reversed:claims[0].index>totals[0].index};
}

function quantities(shot:Beat,text:string,{at,cues,text:caption}:Clock):QuantityDemo|undefined{
  const re=new RegExp('(?<![.\\d负第万亿+-])('+numberPattern+'(?:\\.\\d+)?)'+
    '(分钟|小时|毫秒|秒|千米|公里|厘米|千克|公斤|毫升|米|克|升|元|次|个|张|本|天|倍|%|GB|MB|KB)(?![每/²³])','gi');
  const matches=[...text.matchAll(re)];
  if(matches.length!==2||matches[0][2].toLowerCase()!==matches[1][2].toLowerCase())return;
  if(!/从|变成|下降|升到|提高|降至|增至|减至|原来|现在|只需|相比|对比|分别|后来|缩短/.test(text)&&shot.scene!=='compare')return;
  if(/每|至少|超过|大约|不到|多于|少于|上限|一半|大概|[万亿]|[一二三四五六七八九零]点/.test(text))return;
  const read=(s:string)=>/^\d{1,4}\.\d{1,3}$/.test(s)?Number(s):integer(s);
  const a=read(matches[0][1]),b=read(matches[1][1]);
  if(a===undefined||b===undefined||!(a||b))return;
  const first=at(matches[0][0],.12),second=at(matches[1][0],.52,Math.max(0,caption.indexOf(matches[0][0])+matches[0][0].length));
  return {kind:'quantity',values:[a,b],unit:matches[0][2],labels:[shot.left,shot.right],...cues(first,second,second+12)};
}

function sequence(text:string,{at}:Clock):StepDemo|undefined{
  const parts=text.trim().split(/[，,。；;！!、]/).map(s=>s.trim()).filter(Boolean);
  if(parts.length<2||parts.length>4||!/^(?:先|首先|第一步)/.test(parts[0])||
    !parts.slice(1).every(p=>/^(?:接着|再|然后|最后|第二步|第三步|第四步)/.test(p)))return;
  const labels=parts.map(s=>s.replace(/^(?:首先|先|接着|再|然后|最后|第[一二三四]步)[：:\s]*/,''));
  if(labels.some(s=>s.length<2||s.length>10))return;
  return {kind:'sequence',steps:labels.map((s,i)=>({text:s,at:at(parts[i],i/parts.length)}))};
}


// Transfer is directional. Bind roles to one clause only: combining a noun in
// one sentence with a verb in the next can reverse who sent what to whom.
function transfer(raw:string,{at,cues}:Clock):TransferDemo|undefined{
  const clauses=raw.normalize('NFKC').split(/[，,。！!？?；;]/).map(s=>s.trim()).filter(Boolean);
  const matches:TransferDemo[]=[];
  for(const clause of clauses){
    const s=clause.replace(/\s+/g,'');
    if(/如果|可能|能否|能不|不要|除非|尝试|需要|打算|吗|还是|再把|不一定/.test(s))continue;
    const action='(发给|发送给|发送到|送到|寄到|传给|传到|传递给|移动到|搬到|转到|复制到|写入|存入|存到|同步到|移到|交给|流向|流到)';
    const term='([\\u3400-\\u9FFFa-zA-Z0-9]{1,8}?)';
    const neg='(没有|没能|并未|未能|不能|无法|不会|并没有|没|不)?';
    // “图片从服务器传到浏览器” and “浏览器把请求发给服务器”.
    const a=s.match(new RegExp('^(?:把|将)?'+term+neg+'从'+term+neg+action+term+'$'));
    const b=s.match(new RegExp('^'+term+neg+'(?:把|将)'+term+neg+action+term+'$'));
    const m=a||b;
    if(!m)continue;
    const [from,item]=a?[m[3],m[1]]:[m[1],m[3]],to=m[6];
    if(from===to||[from,item,to].some(v=>/没有|未能|无法|不会|不能|随后|还会|然后|如果|已经|先把|我们|可以|并未/.test(v)))continue;
    const second=at(m[5],.47);
    matches.push({kind:'transfer',from,to,item,verb:m[5],blocked:!!(m[2]||m[4]),
      ...cues(at(a?item:from,.08),second,at(to,.78))});
  }
  return matches.length===1?matches[0]:undefined;
}

export function planDemonstrations(film:Film,timing?:CueTiming):(Demonstration|null)[]{
  let example:PageExample|undefined,previous='';
  return film.shots.map((shot):Demonstration|null=>{
    const raw=shot.lines.join(''),text=words(raw),clock=timeline(shot,film.captions,timing);
    const {at,cues}=clock;
    const localPair=pages(text);
    const linked=!localPair&&previous&&/[一二三四五六七八九十百千\d]页/.test(previous)&&
      /[一二三四五六七八九十百千\d]页/.test(text)&&!/换个|再看一本|另一本|别的书|另一个/.test(text)?
      pages(previous+text):undefined;
    const pair=localPair??linked;
    previous=text;
    if(pair)example={claim:pair.claim,last:pair.last,source:pair.source};
    // New facts or a topic change end the continuity of the previous example.
    else if(/第[〇零一二两三四五六七八九十百千\d]+页|另一本|换个例子|换一本|另外一|[0-9一二三四五六七八九十百千]页/.test(text))example=undefined;
    if(!text||shot.stage){example=undefined;return null}
    if(shot.manualVisual)return null;
    if(shot.graphic&&!['versus','steps','flow','network','filter'].includes(shot.graphic))return null;
    if(pair&&example){
      const ask=linked&&!pair.reversed?0:at(pair.claimText,pair.reversed?.72:.32);
      const last=linked&&pair.reversed?0:at(pair.lastText,pair.reversed?.22:.76);
      const reveal=Math.min(last,Math.round(shot.frames*.88));
      if(pair.reversed)return {...example,kind:'reverse',...cues(last,at(/说|回答|报出|给出/, .5),ask)};
      return {...example,kind:'pages',...cues(ask,at(/翻到|翻开|翻完|末页|全书|只有|总共/,.54),reveal)};
    }
    if(example){
      if(/填空|补空|填上/.test(text)&&/课本|书|小狗|页码/.test(text))
        return {...example,kind:'fill',...cues(at(/没带|没有|忘带/,.12),at(/填空|补空|填上/,.38),at(/照着|接着|填入|猜/,.63))};
      if(/预测|续写|接出|补全/.test(text)&&/页码|原文|下一[个句]|文字/.test(text)&&/没|不一定|未经|未核/.test(text))
        return {...example,kind:'predict',...cues(at(/预测|续写|补全/,.14),at(/没|未核|未经/,.49),at(/接出|像真的|看似/,.72))};
      if(/核对|查证|对照|查阅|翻回/.test(text)&&/书|册子|页码|原文/.test(text)&&!/没核对|未核对|不必|不用|无需|不需要/.test(text))
        return {...example,kind:'verify',...cues(at(/翻|查阅/,.08),at(/原文|原句|原话/,.38),at(/页码/,.71))};
      if(/幻觉|这种错误|这个错误|越界|超出范围|编造|不可能有/.test(text)&&
        (/页码|回答|答案|幻觉|页数/.test(text)||shot.scene==='compare'))
        return {...example,kind:'bounds',...cues(0,at(/幻觉|错误|范围/,.22),at(/顺口|说了|结果|超出/,.62))};
      example=undefined;
    }
    return quantities(shot,text,clock)??sequence(raw,clock)??transfer(raw,clock)??null;
  });
}

export function demonstrationLabel(d:Demonstration){
  switch(d.kind){
    case 'pages':return '报出第 '+d.claim+' 页，翻到末页 '+d.last;
    case 'reverse':return '翻到末页 '+d.last+'，对照第 '+d.claim+' 页';
    case 'fill':return '在页码空格中试填 '+d.claim;
    case 'predict':return '逐词续写，显示尚未核对的页码';
    case 'bounds':return '对照第 '+d.claim+' 页与全书 '+d.last+' 页';
    case 'verify':return '用放大镜核对原文和页码';
    case 'quantity':return d.values.join(d.unit+' → ')+d.unit+' · 按比例对照';
    case 'transfer':return d.item+' · '+d.from+(d.blocked?' ↛ ':' → ')+d.to;
    case 'sequence':return d.steps.map(s=>s.text).join(' → ');
  }
}

// A binary search needs both a concrete consecutive range and a target.
// For an unspecified or sparse list the diagram stays symbolic.
export function searchExample(film:Film,index:number){
  const prior=film.shots.slice(0,index+1).map(s=>words(s.lines.join(''))).join('。');
  if(/不连续|未排序|倒序|从大到小|奇数|偶数|间隔/.test(prior))return;
  const range=prior.match(new RegExp('(?<![.\\d负])('+numberPattern+')(?:到|至|~)('+numberPattern+')(?![\\d.页秒米])'));
  const target=prior.match(new RegExp('(?:目标(?:数|值)?(?:是|为)?(?:找到)?|查找|寻找|找出|找到)(?:数字|号码)?('+numberPattern+')(?![\\d.页秒米个])'));
  if(!range||!target)return;
  const low=integer(range[1]),high=integer(range[2]),needle=integer(target[1]);
  if(low===undefined||high===undefined||needle===undefined||high-low<2||high-low>=18)return;
  const steps:{left:number;right:number;mid:number}[]=[];
  let left=low,right=high;
  while(left<=right){
    const mid=Math.floor((left+right)/2);
    steps.push({left,right,mid});
    if(mid===needle)break;
    if(mid<needle)left=mid+1;else right=mid-1;
  }
  const line=film.shots[index].lines.join('');
  const spokenMid=line.match(new RegExp('(?:中间|中点)(?:的|是|数字|数)?('+numberPattern+')'));
  const focus=spokenMid?steps.findIndex(s=>s.mid===integer(spokenMid[1])):-1;
  const selected=focus>=0?focus:/就找到了|命中目标|成功找到/.test(line)?steps.length-1:undefined;
  return {steps,low,high,needle,selected};
}
