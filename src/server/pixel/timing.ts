import {FPS,type Board,type Film,type Seconds,type Subtitle} from '../../shared/pixel.ts';

export function layout(board:Board, lengths:number[], seconds:Seconds):Film {
  if(seconds===20)return restaurantLayout(board,lengths);
  if(lengths.length!==board.shots.length*2||lengths.some(n=>!Number.isFinite(n)||n<.35||n>12))
    throw new Error('配音数量或长度不正确');
  const frames=seconds*FPS;
  const spoken=lengths.map(n=>Math.ceil(n*FPS));
  const room=frames-spoken.reduce((a,b)=>a+b,0);
  const weights=board.shots.flatMap((_,i)=>[5,10,i===board.shots.length-1?35:14]);
  const total=weights.reduce((a,b)=>a+b,0);
  if(room<total*.46||room>total*1.94)throw new Error('配音总长无法自然匹配目标时长，已保留分镜供检查');
  let w=0;
  function gap(index:number){
    const prev=Math.round(room*w/total);w+=weights[index];return Math.round(room*w/total)-prev;
  }
  const captions:Subtitle[]=[];
  const stamp=(frame:number)=>Math.round(frame*1000/FPS);
  let cursor=0;
  const shots=board.shots.map((shot,i)=>{
    const a=spoken[2*i],b=spoken[2*i+1];
    const first=gap(3*i),pause=gap(3*i+1),post=gap(3*i+2);
    const second=first+a+pause, duration=second+b+post;
    const beat={...shot,from:cursor,frames:duration,first,second,hit:first+Math.round(a*.51),reveal:second+Math.round(b*.42)};
    for(const j of [0,1]){
      const f=cursor+(j?second:first),tail=Math.min(3,Math.floor((j?post:pause)/2));
      captions.push({text:shot.lines[j]!.replace(/[。.]$/u,''),startMs:stamp(f),endMs:stamp(f+spoken[2*i+j]+tail),timestampMs:null,confidence:null});
    }
    cursor+=duration;return beat;
  });
  if(cursor!==frames)throw new Error('合成帧数不一致');
  return {title:board.title,summary:board.summary,frames,shots,captions};
}

// Each spoken line is one acting beat. Reserve silence for the calendar cut,
// the cook's wind-up and the slide onto the table *before* placing speech.
function restaurantLayout(board:Board,lengths:number[]):Film{
  if(board.shots.length!==6||lengths.length!==6||board.shots.some(s=>!s.stage||s.lines.length!==1)||
    lengths.some(v=>!Number.isFinite(v)||v<.35||v>8))throw new Error('面馆短剧需要六句有效录音');
  const voiced=lengths.map(v=>Math.ceil(v*FPS));
  const targets=[93,85,98,116,90,118];
  const lead=[8,6,21,26,21,7];
  const tail=[9,10,17,15,9,15];
  const spans=voiced.map((n,i)=>n+lead[i]+tail[i]);
  const remaining=600-spans.reduce((a,b)=>a+b,0);
  if(remaining<0)throw new Error('对白时长超出二十秒，请缩短台词再制作');
  for(let i=0;i<remaining;i++){
    const key=spans.reduce((best,n,j)=>n/targets[j]<spans[best]/targets[best]?j:best,0);
    spans[key]++;
  }
  let cursor=0;
  const captions:Subtitle[]=[];
  const shots=board.shots.map((s,i)=>{
    const frames=spans[i],from=cursor;
    cursor+=frames;
    const first=lead[i]+Math.floor((frames-lead[i]-tail[i]-voiced[i])*[.21,.12,.12,.23,.42,.32][i]);
    const second=first+voiced[i];
    const hit=Math.round(frames*[.53,.45,.55,.40,.39,.41][i]);
    const reveal=Math.round(frames*[.69,.69,.72,.63,.66,.69][i]);
    captions.push({text:s.lines[0].replace(/[。.]$/u,''),startMs:Math.round((from+first)*1000/FPS),
      endMs:Math.round((from+second+4)*1000/FPS),timestampMs:null,confidence:null});
    return {...s,from,frames,first,second,hit,reveal};
  });
  return {title:board.title,summary:board.summary,shots,captions,frames:cursor};
}

export function asSrt(captions:Subtitle[]){
  function time(n:number){
    const pad=(v:number,d=2)=>String(Math.floor(v)).padStart(d,'0');
    return pad(n/3600000)+':'+pad(n/60000%60)+':'+pad(n/1000%60)+','+pad(n%1000,3);
  }
  return captions.map((c,i)=>[i+1,time(c.startMs)+' --> '+time(c.endMs),c.text,''].join('\n')).join('\n');
}
