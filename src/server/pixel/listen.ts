import {pcmWav,wavInfo} from '../voices/audio.ts';
import {recognizeReference,type SpeechMarks} from '../voices/transcribe.ts';

function compact(s:string){
  return s.toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'').replace(/[他她]/g,'它');
}
// Treat a single substitution gently: ASR often picks a different homophone.
// Missing and extra syllables (especially a repeated character) cost more.
export function difference(expected:string,actual:string){
  const a=Array.from(compact(expected)),b=Array.from(compact(actual));
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const row=[i];
    for(let j=1;j<=b.length;j++)row.push(Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:.55)));
    prev=row;
  }
  const score=prev[b.length];
  const repeat=b.length>a.length&&b.some((c,j)=>j>0&&c===b[j-1]&&!a.join('').includes(c+c));
  const missing=b.length<a.length&&a.join('').includes(b.join(''));
  const consecutive=a.length===b.length&&a.some((c,i)=>i>0&&a[i-1]!==b[i-1]&&c!==b[i]);
  const sizeChange=a.length!==b.length&&!/[a-z0-9]/i.test(expected);
  const retry=repeat||missing||sizeChange||consecutive||Math.abs(a.length-b.length)>=2||score>Math.max(1.4,a.length*.31);
  return {score:score+(repeat?1:0),retry};
}
export function readingPause(text:string){
  const raw=text.replace(/[。，！？；!?、,.]+$/u,'').trim();
  if(/[，。！？；,;]/u.test(raw)||raw.length<8)return raw+'。';
  const words=Array.from(new Intl.Segmenter('zh',{granularity:'word'}).segment(raw));
  const boundary=(i:number)=>Math.abs(i-raw.length*.46)-(/[时后前]/.test(raw[i-1])?2:0)
    +(/[的着个这每把为从在对被将让给]/.test(raw[i-1])?4:0);
  const cut=words.map(w=>w.index).filter(i=>i>=3&&i<=raw.length-3)
    .sort((a,b)=>boundary(a)-boundary(b))[0];
  return cut?raw.slice(0,cut)+'，'+raw.slice(cut)+'。':raw+'。';
}
export async function recognizeTake(audio:Buffer,onMarks?:(marks:SpeechMarks)=>void){
  const {pcm}=wavInfo(audio);
  const pad=Buffer.alloc(Math.max(14400,144000-pcm.length));
  return recognizeReference(pcmWav(Buffer.concat([Buffer.alloc(4800),pcm,pad])),
    onMarks ? marks=>onMarks(marks.map(([t,s])=>[t,Math.max(0,s-.1)])) : undefined);
}
export async function review(text:string,first:Buffer,recognize:(audio:Buffer)=>Promise<string>,
  record:()=>Promise<Buffer>){
  let best=first,checked=false,retaken=false,needsReview=false;
  try{
    const current=difference(text,await recognize(first));
    checked=true;needsReview=current.retry;
    if(current.retry){
      const second=await record();retaken=true;
      const next=difference(text,await recognize(second));
      if((!next.retry&&current.retry)||next.score<current.score){
        best=second;needsReview=next.retry;
      }
    }
  }catch{/* The original voice take is usable when optional local ASR is unavailable. */}
  return {audio:best,checked,retaken,replaced:best!==first,needsReview};
}
