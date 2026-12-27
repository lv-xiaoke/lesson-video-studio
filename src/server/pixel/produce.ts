import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {planDemonstrations,type CueTiming} from '../../shared/demonstration.ts';
import {FPS,readBoard,sameScript,sameSource,type Board,type Receipt,type Phase} from '../../shared/pixel.ts';
import {artNames,planFor} from '../../shared/reference.ts';
import type {SpeechJob} from '../../shared/narration.ts';
import {localModel,legacySpeech,localModels,ZIPVOICE_MODEL,type LocalSpeech} from '../../shared/local-speech.ts';
import {checkedSpeechConfig} from '../providers/tts/index.ts';
import {synthesizeCosyVoice,releaseCosyVoice} from '../providers/tts/cosyvoice.ts';
import {passages,passageLayout,fitSpeed} from './passages.ts';
import {cast,locations} from '../../shared/noodle.ts';
import {synthesizeZipVoice} from '../providers/tts/zipvoice.ts';
import {asrConfig,type SpeechMarks} from '../voices/transcribe.ts';
import {readingPause,recognizeTake,review} from './listen.ts';
import {adjustSpeech,pcmWav,wavInfo} from '../voices/audio.ts';
import {addUsage,applyEdit,condense,editingReason} from './edit.ts';
import {directFilm,replayReply} from './direct.ts';
import {saveJson,movieDir,inspect} from './files.ts';
import {asSrt,layout} from './timing.ts';
import {mix,castVoice,lipSync,chooseSpeed,spokenText,speechLevel} from './sound.ts';
import type {PixelStore,Work} from './store.ts';

export const voiceKey=(hash:string,text:string,speech?:LocalSpeech,alternative=false)=>createHash('sha256')
  .update(JSON.stringify(speech
    ? [localModel(speech.provider),speech.style,hash,text,alternative]
    : [ZIPVOICE_MODEL,hash,text+(alternative?'#alt':'')])).digest('hex');

export function cachedBoard(value:unknown,job:Pick<Work,'brief'|'model'>):{board:Board;usage:Receipt|null}{
  const saved=value as {brief:unknown;engine:string;model:string;board:unknown;usage:Receipt|null};
  if(saved.model!==job.model||saved.engine!==job.brief.engine||
     !sameSource(saved.brief,job.brief))
    throw new Error('已保存的导演稿与创作要求不一致');
  return {board:readBoard(saved.board,job.brief.seconds,job.brief.reference?.pace),usage:saved.usage};
}
function take(path:string){
  try{
    const bytes=readFileSync(path);
    if(bytes.readUInt32LE(4)+8!==bytes.length)return;
    speechLevel(wavInfo(bytes).pcm);
    return bytes;
  }catch{return}
}
async function dub(job:Work,store:PixelStore,dir:string,line:string,index:number,alternative=false){
  const speech=job.brief.speech??legacySpeech;
  const text=alternative&&speech.provider==='zipvoice'?readingPause(spokenText(line)):spokenText(line);
  const key=voiceKey(job.voiceHash,text,job.brief.speech,alternative);
  const path=join(dir,key+'.wav');
  const cached=take(path);
  if(cached)return cached;
  const reusable=job.sourceId??(job.draftId?store.priorRender(job.draftId,job.id):undefined);
  if(reusable){
    const original=take(join(movieDir(reusable),'takes',key+'.wav'));
    if(original){
      writeFileSync(path+'.part',original);renameSync(path+'.part',path);
      return original;
    }
  }
  const task:SpeechJob={
    id:job.id+'-'+index,projectId:job.id,sceneId:'take-'+index,version:1,signature:key,
    model:localModel(speech.provider),text,voice:{voiceId:job.brief.voiceId!,speed:1,style:speech.style},referenceHash:job.voiceHash,
    pricePer10k:0,status:'running',error:null,createdAt:job.createdAt,
  };
  const {audio}=speech.provider==='cosyvoice'
    ? await synthesizeCosyVoice(task,store.voices,alternative?164:163)
    : await synthesizeZipVoice(task,store.voices);
  speechLevel(wavInfo(audio).pcm);
  writeFileSync(path+'.part',audio);renameSync(path+'.part',path);
  return audio;
}

export async function produce(job:Work,store:PixelStore){
  const {id,brief,model}=job;
  const update=(phase:Phase,p:number,message:string)=>store.progress(id,phase,p,message);
  const dir=movieDir(id),takes=join(dir,'takes'),plan=join(dir,'director.json');
  mkdirSync(takes,{recursive:true});
  update('plan',.015,'正在检查本地音色和渲染环境');
  if(store.voices.active(brief.voiceId!).hash!==job.voiceHash)throw new Error('绑定的本地音色已变更');
  const speech=brief.speech??legacySpeech;
  const health=await checkedSpeechConfig(speech.provider);
  if(!health.configured)throw new Error(health.reason||'本地配音服务未启动');
  const {preflight,illustrate,finalize}=await import('./render.ts');
  await preflight();
  if(job.draftId){
    update('plan',.05,'读取已确认分镜，不请求导演模型');
    const board=readBoard(store.lockedBoard(id),brief.seconds,brief.reference?.pace);
    saveJson(plan,{brief,model,engine:brief.engine,board,usage:{promptTokens:0,completionTokens:0},draftId:job.draftId});
  }else if(job.sourceId){
    update('plan',.05,'复用分镜与本机音色，不请求云端导演');
    const parent=inspect(store.remasterParent(job));
    if(parent.status!=='succeeded'||!parent.board||!sameScript(parent.brief,brief))
      throw new Error('原影片的分镜不可用，已停止本地重制');
    saveJson(plan,{brief,model,engine:brief.engine,board:readBoard(parent.board,brief.seconds,brief.reference?.pace),
      usage:{promptTokens:0,completionTokens:0},sourceId:parent.id});
  }else if(!existsSync(plan)){
    const receipt=join(dir,'reply.json');
    const saved=existsSync(receipt);
    update('plan',.05,saved?'正在重新检查已保存的导演回复':(brief.engine==='deerflow'?'DeerFlow':'DeepSeek')+' 正在写口播稿、设计分镜和角色动作');
    const draft=saved?replayReply(brief,model,JSON.parse(readFileSync(receipt,'utf8'))):
      await directFilm(brief,model,undefined,reply=>{
        saveJson(receipt,reply);
        store.record(id,job.title,reply.usage);
      });
    saveJson(plan,{brief,...draft});
  }
  const source=cachedBoard(JSON.parse(readFileSync(plan,'utf8')),job);
  let {board,usage}=source;
  const reason=brief.story?null:editingReason(board,brief.seconds);
  const editPath=join(dir,'editor-reply.json');
  const corrected=join(dir,'edited.json');
  if(!brief.story&&!job.draftId&&!job.sourceId&&existsSync(corrected)){
    ({board,usage}=cachedBoard(JSON.parse(readFileSync(corrected,'utf8')),job));
  }else if(!brief.story&&!job.draftId&&!job.sourceId&&(reason||existsSync(editPath))){
    if(!brief.polish&&!existsSync(editPath))throw new Error(reason+'，可启用精简后继续');
    update('plan',.09,existsSync(editPath)?'正在检查已保存的精简稿':'正在精简解说，保留分镜并核对字数');
    const result=existsSync(editPath)?applyEdit(board,brief,model,JSON.parse(readFileSync(editPath,'utf8'))):
      await condense(board,brief,model,r=>{
        saveJson(editPath,r);
        store.record(id,board.title,addUsage(usage,r.usage));
      });
    board=result.board;usage=addUsage(usage,result.usage);
    saveJson(corrected,{brief,model,engine:brief.engine,board,usage});
  }
  store.record(id,board.title,usage);
  // Archived two-line jobs can resume with their exact takes. A new dub joins
  // short phrases before synthesis, while character dialogue keeps its turns.
  const parts=!brief.story&&(brief.speech||board.shots.some(s=>s.lines.length===1))?passages(board):null;
  const lines=parts?parts.map(p=>p.text):board.shots.flatMap(s=>s.lines);
  const marks:SpeechMarks[]=[];
  writeFileSync(join(dir,'script.txt'),[board.title,board.summary,'',
    ...board.shots.flatMap((s,i)=>s.stage?
      [(i+1)+'. '+s.title+' · '+locations[s.stage.set],cast[s.stage.speaker]+'　'+s.lines[0],'']:
      [(i+1)+'. '+s.title,...s.lines,''])].join('\r\n'),'utf8');
  const raws:Buffer[]=[];
  const localASR=await asrConfig();
  const listening={checked:0,retakes:0,replaced:0,reviewLines:[] as number[]};
  for(const [i,line] of lines.entries()){
    update('voice',.12+.33*i/lines.length,localModels[speech.provider]+' 配音 '+(i+1)+' / '+lines.length+' · '+line);
    const first=await dub(job,store,takes,line,i);
    if(!localASR.configured){raws.push(first);continue}
    const stamps=new Map<Buffer,SpeechMarks>();
    const choice=await review(spokenText(line),first,
      audio=>recognizeTake(audio,parts?m=>stamps.set(audio,m):undefined),async()=>{
      update('voice',.12+.33*i/lines.length,'正在复听并重录第 '+(i+1)+' 段');
      return dub(job,store,takes,line,i,true);
    });
    if(choice.checked)listening.checked++;
    if(choice.retaken)listening.retakes++;
    if(choice.replaced)listening.replaced++;
    if(choice.needsReview)listening.reviewLines.push(i+1);
    marks[i]=stamps.get(choice.audio)??[];
    raws.push(choice.audio);
  }
  if(speech.provider==='cosyvoice')releaseCosyVoice();
  update('cut',.45,'按实录时长对齐口播、字幕和动作');
  const voices=brief.story?raws.map((wav,i)=>pcmWav(castVoice(wavInfo(wav).pcm,board.shots[i].stage!.speaker))):raws;
  const total=voices.reduce((sum,wav)=>sum+wavInfo(wav).durationSeconds,0);
  const speed=brief.speech||parts?fitSpeed(total,brief.seconds,speech.speed,!!brief.story):
    brief.story?Math.max(1,Math.min(1.24,Math.ceil(total/13.95*1000)/1000)):chooseSpeed(total,brief.seconds);
  const pcm:Buffer[]=[];
  for(const wav of voices)pcm.push(wavInfo(await adjustSpeech(wav,speed)).pcm);
  const planForMovie=planFor(brief,board.shots.length);
  const timing:CueTiming=new Map();
  const film=parts?passageLayout(board,parts,pcm,brief.seconds,marks,speed,brief.reference?.pace?planForMovie.frames:undefined,timing):layout(board,pcm.map(buf=>buf.length/48000),brief.seconds);
  if(!brief.story){
    film.visual=planForMovie.style;
    film.demonstrations=planDemonstrations(film,timing);
    if(planForMovie.accent)film.accent=planForMovie.accent;
  }
  if(brief.story)film.shots.forEach((s,i)=>{s.lip=lipSync(pcm[i])});
  saveJson(join(dir,'timeline.json'),film);
  writeFileSync(join(dir,'captions.srt'),asSrt(film.captions),'utf8');
  update('cut',.48,'混合对白、配乐和动作音效');
  writeFileSync(join(dir,'mix.s16le'),mix(film,pcm));
  update('render',.50,'正在绘制'+artNames[planForMovie.style]+'与封面');
  let last=0;
  try{
    await illustrate(dir,film,p=>{
      if(Date.now()-last<650&&p<1)return;
      last=Date.now();
      update('render',.50+p*.45,'渲染动画 · '+Math.floor(p*100)+'%');
    });
  }catch(error){
    console.error('Pixel render',error instanceof Error?error.message.slice(0,650):'unknown');
    throw new Error('动画渲染失败，请检查本机资源和渲染日志后继续');
  }
  update('check',.955,'合成音画，解码核验每一帧并生成分镜图');
  try{
    const report=await finalize(dir,film,speed);
    saveJson(join(dir,'quality.json'),{...report,listening,segments:lines.length,
      segmentStarts:film.speechStarts?.map(f=>Math.round(f*1000/FPS))});
  }catch(error){
    console.error('Pixel export',error instanceof Error?error.message.slice(0,650):'unknown');
    throw new Error('成片检查未通过，未交付不完整的文件。请检查 FFmpeg 日志后继续');
  }
  store.finish(id);
}
export function failureMessage(error:unknown){
  if(error instanceof Error&&error.message.length<=200&&!/[\r\n]|[a-z]:\\|\/|sk-[a-z0-9]{8}/i.test(error.message))return error.message;
  return '本地制作中断，请检查后台程序日志后继续';
}
