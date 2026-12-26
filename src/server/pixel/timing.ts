import {FPS,type Board,type Film,type Seconds,type Subtitle} from '../../shared/pixel.ts';

export function layout(board:Board, lengths:number[], seconds:Seconds):Film {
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
      captions.push({text:shot.lines[j].replace(/[。.]$/u,''),startMs:stamp(f),endMs:stamp(f+spoken[2*i+j]+tail),timestampMs:null,confidence:null});
    }
    cursor+=duration;return beat;
  });
  if(cursor!==frames)throw new Error('合成帧数不一致');
  return {title:board.title,summary:board.summary,frames,shots,captions};
}
export function asSrt(captions:Subtitle[]){
  function time(n:number){
    const pad=(v:number,d=2)=>String(Math.floor(v)).padStart(d,'0');
    return pad(n/3600000)+':'+pad(n/60000%60)+':'+pad(n/1000%60)+','+pad(n%1000,3);
  }
  return captions.map((c,i)=>[i+1,time(c.startMs)+' --> '+time(c.endMs),c.text,''].join('\n')).join('\n');
}
