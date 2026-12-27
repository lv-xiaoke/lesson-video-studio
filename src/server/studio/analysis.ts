import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {asrConfig,recognizeReference,type SpeechMarks} from '../voices/transcribe.ts';
import {extractReference,mediaCommand} from '../voices/extract.ts';
import {managedPath} from '../storage/index.ts';
import {artNames,storyNames,maxSeconds,validId,type Analysis,type Profile,type Structure,type Art} from '../../shared/reference.ts';
import {FPS,type Detail} from '../../shared/pixel.ts';
import type {RefTask,StudioStore} from './store.ts';
import {gridSamples,gridSize,gridWidth,gridHeight,pixelGrid} from './pixel-grid.ts';

const run=promisify(execFile);
const width=96,height=54,stride=width*height*3;
const round=(n:number)=>Math.round(n*1000)/1000;
const mean=(a:number[])=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
const median=(a:number[])=>a.length?[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)]:0;
const spread=(a:number[])=>{const m=median(a);return median(a.map(v=>Math.abs(v-m)))};
export const referenceFolder=(id:string)=>{
  if(!validId(id))throw new Error('参考片编号无效');
  return 'references/'+id;
};

// Speech stays on this computer. Only a closed set of structural labels goes to the director.
export function structureOf(text:string):{structure:Structure;storyNote:string}{
  if(!text)return {structure:'steps',storyNote:'没有可用的讲话内容，暂用分步讲解，可手动更改。'};
  const hits=(re:RegExp)=>text.match(re)?.length||0;
  const scores:[Structure,number,string][]=[
    ['contrast',hits(/以为|误[区会]|真的是|并不是|并非|实际上|其实|恰恰相反|不是.{1,18}而是|对比|反过来|看起来.{1,10}却/g)*2,'先提出猜想，再解释差异或纠正误解'],
    ['action',hits(/你说|说道|问道|答道|喊道|老板|一碗|我来|我想要|帮我|[「」“”]/g),'有角色对话、请求或回应'],
    ['story',hits(/比方说|假如|比如|举个|就像|想象|好比|有一天|小明|有一次|上次|这次|昨天|今天|第二天|又要|下次|第一次|第二次/g)*1.25,'围绕一个生活场景、例子或类比展开'],
    ['steps',hits(/首先|第一步|第二步|第一[，、]|接着|然后|最后|第三|[一二三]是|接下来|分成|依次|步骤/g)*1.5,'出现了有顺序的说明或操作']
  ];
  const best=scores.sort((a,b)=>b[1]-a[1])[0];
  return best[1]>0?{structure:best[0],storyNote:best[2]+'，建议用'+storyNames[best[0]]+'。'}:
    {structure:'steps',storyNote:'讲稿里没有鲜明的情境或对照线索，建议先用分步讲解。'};
}
export function fromMovie(movie:Detail):Analysis{
  const film=movie.film;
  if(!film?.shots.length||movie.status!=='succeeded')throw new Error('请使用已经完成并带有分镜的影片');
  const starts=film.shots.map(s=>round(s.from/FPS));
  const transcript=film.shots.flatMap(s=>s.lines).join('');
  const read=structureOf(transcript);
  const structure=movie.brief.story?'action':movie.brief.reference?.structure??read.structure;
  const style=film.visual??movie.brief.reference?.style??movie.brief.visual??'pixel';
  return {width:1920,height:1080,hasAudio:true,method:'timeline',transcript,
    voiceNote:'直接使用这版的分镜和讲稿，没有重新识别音色。',storyNote:movie.brief.story?'这版用面馆角色对话推动情节。':
      movie.brief.reference?.structure?'沿用这版保存的讲述方式。':read.storyNote,
    visualNote:'来自本机成片的渲染记录，使用'+artNames[style]+'。',keyframes:starts,
    detected:{seconds:film.frames/FPS,starts,structure,style,accent:film.accent}};
}

// Compare adjacent downsampled frames in RGB. A robust threshold and temporal suppression
// reduce false positives from subtle animation, subtitles, fades and close camera moves.
export function visualFeatures(raw:Buffer,rate:number,seconds:number,luma?:Buffer){
  const n=Math.floor(raw.length/stride);
  if(!n)throw new Error('视频中没有可解码的画面');
  const distances:number[]=[],colors=new Map<number,{count:number;sums:number[]}>();
  let light=0,saturation=0,edges=0,white=0,dark=0;
  for(let f=0;f<n;f++){
    let dist=0;
    for(let k=0;k<stride;k+=3){
      const i=f*stride+k, r=raw[i],g=raw[i+1],b=raw[i+2];
      const y=(3*r+6*g+b)/10,range=Math.max(r,g,b)-Math.min(r,g,b);
      light+=y;saturation+=range;
      if(y>205)white++;
      if(y<95)dark++;
      if(k%(width*3)&&Math.abs(raw[i-3]-r)+Math.abs(raw[i-2]-g)+Math.abs(raw[i-1]-b)>130)edges++;
      if(f>0)dist+=Math.abs(raw[i-stride]-r)+Math.abs(raw[i-stride+1]-g)+Math.abs(raw[i-stride+2]-b);
      if(range>42&&y>65&&y<224){
        const key=(r>>5)*64+(g>>5)*8+(b>>5);
        let item=colors.get(key);
        if(!item){item={count:0,sums:[0,0,0]};colors.set(key,item)}
        item.count++;item.sums[0]+=r;item.sums[1]+=g;item.sums[2]+=b;
      }
    }
    distances.push(dist/stride);
  }
  const scale=n*height*width;
  light/=scale;saturation/=scale;white/=scale;dark/=scale;edges/=scale;
  const best=[...colors.values()].sort((a,b)=>b.count-a.count)[0];
  const accent=best?'#'+best.sums.map(v=>Math.round(v/best.count).toString(16).padStart(2,'0')).join(''):undefined;
  // Estimate a typical strong cut before accepting smaller within-shot changes (e.g. revealing a caption).
  const peak=median([...distances].sort((a,b)=>b-a).slice(0,Math.max(3,Math.ceil(seconds/6))));
  const baseline=median(distances),gate=Math.max(6,baseline*2.25,baseline+spread(distances)*4,Math.min(24,peak*.48));
  const cuts=[0];
  for(const [i,score] of distances.map((v,i)=>[i,v]).sort((a,b)=>b[1]-a[1])){
    const t=round(i/rate);
    if(score<gate||cuts.length>=400)break;
    if(t<.9||t>seconds-.9||cuts.some(x=>Math.abs(t-x)<1.15))continue;
    const before=mean(distances.slice(Math.max(0,i-3),i));
    const after=mean(distances.slice(i+1,i+4));
    if(score>Math.max(6,1.28*Math.max(before,after)))cuts.push(t);
  }
  cuts.sort((a,b)=>a-b);
  const pixelated=!!luma&&pixelGrid(luma)&&saturation>12&&white<.42;
  let style:Art='clean';
  if(saturation<11&&white>.48)style='ink';
  else if(white>.42&&edges>.036)style='lesson';
  else if(pixelated||(!luma&&dark>.47&&edges>.085&&saturation>19))style='pixel';
  else if(dark>.50||saturation>50)style='science';
  else if(edges>.095)style='lesson';
  const visualNote='取样 '+n+' 帧。'+(light<106?'暗色为主':light>168?'亮色为主':'明暗适中')+'，'+
    (saturation<12?'接近黑白':saturation>50?'颜色鲜明':'色彩柔和')+'，'+(edges>.085?'细节较多':'大块留白或色面较多')+'。'+
    (pixelated?'多帧可见规则像素边缘与平坦色块。':'')+'最接近的模板为'+artNames[style]+'。';
  return {starts:cuts,style,accent,visualNote};
}
function voiceWindows(seconds:number){
  if(seconds<3.3)return [];
  const total=seconds-.22;
  if(total>108)return [0,.32,.66,1].map(x=>({start:round((total-23)*x),duration:23}));
  const count=Math.ceil(total/27);
  return Array.from({length:count},(_,i)=>({start:round(total*i/count),duration:round(total/count)}));
}
async function analyzeSpeech(task:RefTask,seconds:number,hasAudio:boolean,progress:(n:number,msg:string)=>void){
  const windows=voiceWindows(seconds),texts:string[]=[],breaks=[0];
  let voiceNote='视频没有音轨，可手动选择讲法。';
  if(hasAudio&&windows.length&&(await asrConfig()).configured){
    for(const [i,span] of windows.entries()){
      progress(.46+.3*i/windows.length,'本机识别讲法 · '+(i+1)+' / '+windows.length);
      try{
        const wav=await extractReference(managedPath(task.source.path),task.source.extension,span.start,span.duration);
        const tokens:SpeechMarks=[];
        const words=await recognizeReference(wav,m=>tokens.push(...m));
        texts.push(words);
        for(let j=1;j<tokens.length;j++){
          const t=tokens[j][1]+span.start;
          if(tokens[j][1]-tokens[j-1][1]>.46&&t-breaks.at(-1)!>2&&t<seconds-1.5)breaks.push(round(t));
        }
      }catch{/* A silent or noisy section must not discard the video. */}
    }
    voiceNote=texts.length?'SenseVoice 在本机识别了 '+texts.length+' / '+windows.length+' 段'+(seconds>108?'抽样语音':'语音')+'，仅用于判断讲法。':'未能稳定识别语音，可手动指定讲法。';
  }else if(hasAudio)voiceNote=windows.length?'本机识别服务未就绪，请手动指定讲法或稍后重新分析。':'视频过短，未提取口播。';
  return {transcript:texts.join(' ').slice(0,4000),voiceNote,breaks};
}
export async function analyze(task:RefTask,store:StudioStore):Promise<Analysis>{
  const {ref,source}=task;
  const report=(value:number,note:string)=>store.refProgress(ref.id,value,note);
  const path=managedPath(source.path),dir=managedPath(referenceFolder(ref.id));
  await mkdir(dir,{recursive:true});
  const demux=source.extension==='webm'||source.extension==='mkv'?'matroska':'mov';
  const media=['-protocol_whitelist','file,pipe','-f',demux,'-i',path];
  const probe=await mediaCommand('ffprobe',['-v','error',...media,'-show_entries',
    'format=duration:stream=codec_type,codec_name,width,height,duration:stream_disposition=attached_pic','-of','json']);
  const info=JSON.parse(probe.toString('utf8'));
  type Stream={codec_type:string;codec_name:string;width:number;height:number;duration?:string;disposition?:{attached_pic?:number}};
  const video=info.streams?.find((s:Stream)=>s.codec_type==='video'&&!s.disposition?.attached_pic) as Stream|undefined;
  const audio=info.streams?.find((s:Stream)=>s.codec_type==='audio') as Stream|undefined;
  if(!video||!video.width||!video.height||video.width*video.height>33554432)throw new Error('未找到可用的视频轨，或分辨率过高');
  const seconds=round(Number(info.format?.duration??video.duration));
  if(!Number.isFinite(seconds)||seconds<.5||seconds>maxSeconds)throw new Error('请选择 0.5 秒至 20 分钟的视频');
  report(.09,'抽取画面，分析颜色与切镜');
  const rate=seconds<=240?4:seconds<=600?2:1;
  const input=['-nostdin','-loglevel','error','-y','-threads','2',...media,'-map','0:V:0','-t',String(seconds)];
  const raw=await mediaCommand('ffmpeg',[...input,'-an','-vf','fps='+rate+',scale=96:54:flags=area,format=rgb24','-frames:v','1201','-f','rawvideo','pipe:1'],stride*1202);
  // Bound the extra pass, including on a long upload. A failed optional probe
  // must not prevent the original cut, colour and speech analysis.
  const span=Math.min(seconds,60);
  const luma=await mediaCommand('ffmpeg',[...input.slice(0,-2),'-t',String(span),'-an','-vf',
    'fps='+gridSamples+'/'+span+',scale='+gridWidth+':'+gridHeight+':flags=area,format=gray',
    '-frames:v',String(gridSamples),'-f','rawvideo','pipe:1'],gridSize*(gridSamples+1)).catch(()=>undefined);
  const stats=visualFeatures(raw,rate,seconds,luma?.length?luma:undefined);
  const at=Array.from({length:6},(_,i)=>round((i+.5)*seconds/6));
  const file=async(name:string,cmd:string[])=>{
    const tmp=join(dir,'tmp-'+name);
    try{
      await run('ffmpeg',[...cmd,tmp],{windowsHide:true,timeout:600000,maxBuffer:524288});
      await rename(tmp,join(dir,name));
    }catch{throw new Error('参考片预览生成失败，请尝试标准的 MP4 或 WebM 视频')}
  };
  report(.29,'制作封面与六张关键帧');
  const fit='scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2:color=0x142331,setsar=1';
  await file('poster.jpg',[...input,'-an','-ss',String(Math.min(1.25,seconds*.09)),'-vf',fit,'-frames:v','1','-q:v','3']);
  await file('strip.jpg',[...input,'-an','-vf','fps=6/'+seconds+':round=up,'+fit+',tile=6x1:nb_frames=6','-frames:v','1','-q:v','4']);
  const speech=await analyzeSpeech(task,seconds,!!audio,report);
  // Normalize incompatible containers/codecs for the browser, without exposing the input path.
  report(.81,'准备可拖动播放的本机预览');
  const copy=video.codec_name==='h264'&&['mp4','mov','m4v'].includes(source.extension);
  await file('preview.mp4',[...input,'-map','0:a:0?',...(copy?['-c:v','copy']:['-vf','scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1',
    '-c:v','libx264','-preset','veryfast','-threads','3','-pix_fmt','yuv420p','-crf','22']),
    '-sn','-dn','-map_metadata','-1','-c:a',audio?.codec_name==='aac'?'copy':'aac','-movflags','+faststart']);
  let {structure,storyNote}=structureOf(speech.transcript);
  let method:Analysis['method']='cuts',starts=stats.starts;
  if(starts.length<Math.max(2,seconds/14)){
    if(seconds<=108&&speech.breaks.length>=Math.max(3,seconds/12)){
      method='speech';starts=speech.breaks;
    }else{
      method='estimate';
      const count=Math.max(1,Math.round(seconds/5));
      starts=Array.from({length:count},(_,i)=>round(i*seconds/count));
    }
  }
  let visualNote=stats.visualNote,style=stats.style;
  if(source.kind==='export'&&source.id){
    const job=store.projects.job(source.id);
    if(job){
      const scenes=job.lesson.scenes;
      const total=scenes.reduce((n,s)=>n+s.durationSeconds,0);
      if(Math.abs(total-seconds)<.25){
        let cursor=0;
        starts=scenes.map(s=>{const offset=cursor;cursor+=s.durationSeconds;return round(offset)});
        method='timeline';
      }
      const script=scenes.map(s=>s.narration).join('').slice(0,4000);
      if(script){speech.transcript=script;({structure,storyNote}=structureOf(script));speech.voiceNote='使用这次课程导出时保存的讲稿。'}
      style='lesson';visualNote='来源为本机课程导出。'+stats.visualNote.split('最接近')[0];
    }
  }
  const detected:Profile={seconds,starts,structure,style,accent:stats.accent};
  return {width:video.width,height:video.height,hasAudio:!!audio,method,transcript:speech.transcript,
    voiceNote:speech.voiceNote,visualNote,storyNote,keyframes:at,detected};
}
