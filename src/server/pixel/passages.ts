import { FPS, textWidth, type Board, type Film, type Subtitle, type Shot, type Seconds } from '../../shared/pixel.ts';
import type {CueTiming} from '../../shared/demonstration.ts';
import type { SpeechMarks } from '../voices/transcribe.ts';
import { spokenText } from './sound.ts';

type Cue = { shot: number; text: string };
export type Passage = { cues: Cue[]; text: string };
const compact = (text: string) => spokenText(text).toLowerCase().replace(/[\p{P}\p{S}\s]/gu,'');
const terminal = /[。！.…！？!?][”’」』）"]*$/u;
const splitPoint = /[，、；：,;:]$/u;
const closing = /^[，。、！？：；,.:!?;”’」』）]/u;

// Preserve words and punctuation. Captions are display units, never TTS calls.
export function subtitleParts(input: string): string[] {
  const tokens = new Intl.Segmenter('zh',{granularity:'word'}).segment(input);
  const words = Array.from(tokens, v=>v.segment).flatMap(word=>textWidth(word)>16?Array.from(word):[word]);
  const pieces: string[] = [];
  let start = 0;
  while (start < words.length) {
    const rest = words.slice(start).join('');
    if (textWidth(rest) <= 17) { pieces.push(rest); break; }
    let cut = start + 1, best = Infinity;
    for (let i=start+1;i<words.length;i++) {
      const left=words.slice(start,i).join('');
      const size=textWidth(left);
      if (size > 19) break;
      if (size < 4 || closing.test(words[i]) || !compact(left) || !compact(words.slice(i).join(''))) continue;
      const cost = Math.abs(size-Math.min(14,textWidth(rest)/2)) + (textWidth(rest)-size < 4 ? 12 : 0)
        - (terminal.test(left)?7:splitPoint.test(left)?5:0)
        + (/[“‘「『（的把被在给让从]$/u.test(left)?5:0);
      if (cost<best) { cut=i; best=cost; }
    }
    pieces.push(words.slice(start,cut).join(''));
    start=cut;
  }
  return pieces.filter(s=>s.trim());
}

export function passages(board: Board): Passage[] {
  const result: Passage[]=[];
  for (const [index,shot] of board.shots.entries()) {
    const text=shot.lines.join('');
    const cues=subtitleParts(text).map(part=>({shot:index,text:part}));
    const last=result.at(-1);
    const join = last && !shot.stage && !board.shots[last.cues[0].shot].stage &&
      compact(last.text+text).length<=46 &&
      (!terminal.test(last.text) || compact(text).length<=11 || compact(last.text).length<=11);
    if (join) {
      last.text+=text;
      last.cues.push(...cues);
    } else result.push({text,cues});
  }
  return result;
}

// Map each source character to a matching timed ASR token. Punctuation, merged
// tokens, homophones and missing words do not shift every subsequent caption.
function anchors(text:string, marks:SpeechMarks) {
  const source=Array.from(compact(text));
  const heard=marks.flatMap(([token,t])=>Array.from(compact(token),char=>({char,t})));
  const found=new Map<number,number>();
  const n=source.length,m=heard.length;
  if (!m || m>n*2 || m<n*.5) return found;
  const dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)
    dp[i][j]=source[i]===heard[j].char?1+dp[i+1][j+1]:Math.max(dp[i][j+1],dp[i+1][j]);
  if(dp[0][0]<n*.55)return found;
  for(let i=0,j=0;i<n&&j<m;) {
    if(source[i]===heard[j].char){found.set(i++,heard[j++].t);continue;}
    if(dp[i+1][j]>=dp[i][j+1])i++;else j++;
  }
  return found;
}

function cueOffsets(part:Passage,pcm:Buffer,marks:SpeechMarks[],index:number,speed:number) {
  const frameBytes=48000/FPS,frames=Math.ceil(pcm.length/frameBytes);
  const units=part.cues.map(c=>Math.max(1,Array.from(compact(c.text)).length));
  const total=units.reduce((a,b)=>a+b,0);
  const map=anchors(part.text,marks[index]??[]);
  const offsets=[0];
  const min=Math.min(9,Math.floor(frames/units.length));
  if(min<1)throw new Error('配音过短，无法对齐字幕');
  let count=0;
  for(let j=1;j<units.length;j++) {
    count+=units[j-1];
    const low=offsets[j-1]+min, high=frames-min*(units.length-j);
    const timed=map.get(count);
    let cut=timed===undefined?NaN:Math.round(timed*FPS/speed);
    if(!Number.isFinite(cut)||cut<low||cut>high) {
      // If ASR is unavailable, prefer an actual breath near the estimated boundary.
      const target=Math.max(low,Math.min(high,Math.round(frames*count/total)));
      cut=target;
      let best=Infinity;
      for(let f=Math.max(low,target-9);f<=Math.min(high,target+9);f++) {
        let power=0;
        for(let p=(f-1)*frameBytes;p<Math.min((f+1)*frameBytes,pcm.length);p+=8)
          power+=(pcm.readInt16LE(p)/32768)**2;
        const score=Math.log(.005+power)+.23*Math.abs(f-target);
        if(score<best){best=score;cut=f;}
      }
    }
    offsets.push(cut);
  }
  return {times:[...offsets,frames],map,units};
}

export function fitSpeed(total:number,seconds:Seconds,speed:number,story:boolean) {
  if(!Number.isFinite(total)||total<=0||!Number.isFinite(speed)||speed<=0)throw new Error('配音时长无效');
  const min=total/(story?13.95:seconds*.927);
  // Keep the requested pace whenever speech fits. Never truncate the ending.
  const fitted=Math.max(min,story?speed:Math.min(speed,total/(seconds*.80)));
  return Math.min(1.35,Math.max(.84,Math.ceil(fitted*1000)/1000));
}

export function passageLayout(board:Board,parts:Passage[],pcm:Buffer[],seconds:Seconds,marks:SpeechMarks[],speed:number,targetFrames?:number[],timing?:CueTiming):Film {
  if(!parts.length || pcm.length!==parts.length || seconds===20) throw new Error('旁白段数与分镜不符');
  const frames=seconds*FPS;
  const durations=pcm.map(p=>Math.ceil(p.length*FPS/48000));
  const slack=frames-durations.reduce((a,b)=>a+b,0);
  if(slack<parts.length*2 || slack>frames*.40) throw new Error('旁白无法自然匹配目标时长，请调整文案或语速');
  const weights=[.35,...parts.map((p,i)=>i===parts.length-1?1.65:/[？?！!][”’」』]*$/.test(p.text)?1.35:terminal.test(p.text)?1:.55)];
  if(targetFrames){
    if(targetFrames.length!==board.shots.length||targetFrames.some(f=>!Number.isInteger(f)||f<1)||targetFrames.reduce((a,b)=>a+b,0)!==frames)
      throw new Error('参考节奏与目标时长不一致');
    // Never cut speech for a visual beat. Only distribute available silence, including half-pauses at a cut.
    let cursor=0;
    for(let i=0;i<parts.length;i++){
      const last=parts[i].cues.at(-1)!.shot;
      const limit=targetFrames.slice(0,last+1).reduce((a,b)=>a+b,0);
      const more=parts[i+1]?.cues[0]?.shot===last;
      const room=more?0:Math.max(0,limit-cursor-durations[i]);
      weights[i+1]=weights[i+1]*.28+Math.min(room,60)/8;
      cursor+=durations[i]+room;
    }
  }
  const sum=weights.reduce((a,b)=>a+b,0);
  let carry=0;
  function gap(i:number) {
    const start=Math.round(carry*slack/sum);
    carry+=weights[i];return Math.round(carry*slack/sum)-start;
  }
  const speechStarts:number[]=[],captions:Subtitle[]=[];
  const beats=board.shots.map(()=>[] as {start:number;end:number}[]);
  const ms=(f:number)=>Math.round(1000*f/FPS);
  let cursor=gap(0);
  for(const [i,p] of parts.entries()) {
    speechStarts.push(cursor);
    const {times,map,units}=cueOffsets(p,pcm[i],marks,i,speed);
    const pause=gap(i+1);
    for(const [j,c] of p.cues.entries()) {
      const start=cursor+times[j],end=cursor+times[j+1];
      beats[c.shot].push({start,end});
      const linger=j===p.cues.length-1?Math.min(3,Math.floor(pause/2)):0;
      const caption={text:c.text.trim().replace(/[。.]$/u,''),startMs:ms(start),endMs:ms(end+linger),timestampMs:null,confidence:null};
      captions.push(caption);
      if(timing&&map.size){
        const base=units.slice(0,j).reduce((sum,n)=>sum+n,0),origin=cursor;
        timing.set(caption,prefix=>{
          const t=map.get(base+Array.from(compact(prefix)).length);
          if(t===undefined)return;
          const absolute=origin+Math.round(t*FPS/speed);
          return absolute>=start&&absolute<end?absolute:undefined;
        });
      }
    }
    cursor+=durations[i]+pause;
  }
  if(cursor!==frames || beats.some(b=>!b.length))throw new Error('字幕对齐不完整');
  const boundaries=[0,...beats.slice(1).map((b,i)=>Math.round((beats[i].at(-1)!.end+b[0].start)/2)),frames];
  const shots=board.shots.map((shot:Shot,i)=>{
    const from=boundaries[i], span=boundaries[i+1]-from, cues=beats[i];
    const first=cues[0].start-from,end=cues.at(-1)!.end-from;
    const second=cues.length===1?Math.round((first+end)/2):cues[Math.floor(cues.length/2)].start-from;
    return {...shot,from,frames:span,first,second,hit:Math.floor((first+second)/2),reveal:Math.round(second+(end-second)*.42)};
  });
  return {title:board.title,summary:board.summary,frames,shots,captions,speechStarts};
}
