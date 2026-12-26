import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {readBoard,sameSource,type Board,type Receipt,type Phase} from '../../shared/pixel.ts';
import {ZIPVOICE_MODEL} from '../../shared/narration.ts';
import {cast,locations} from '../../shared/noodle.ts';
import {synthesizeZipVoice,zipvoiceHealth} from '../providers/tts/zipvoice.ts';
import {asrConfig} from '../voices/transcribe.ts';
import {readingPause,recognizeTake,review} from './listen.ts';
import {adjustSpeech,pcmWav,wavInfo} from '../voices/audio.ts';
import {addUsage,applyEdit,condense,editingReason} from './edit.ts';
import {directFilm,replayReply} from './direct.ts';
import {saveJson,movieDir,inspect} from './files.ts';
import {asSrt,layout} from './timing.ts';
import {mix,castVoice,lipSync,chooseSpeed,spokenText,speechLevel} from './sound.ts';
import type {PixelStore,Work} from './store.ts';

export const voiceKey=(hash:string,text:string)=>createHash('sha256')
  .update(JSON.stringify([ZIPVOICE_MODEL,hash,text])).digest('hex');

export function cachedBoard(value:unknown,job:Pick<Work,'brief'|'model'>):{board:Board;usage:Receipt|null}{
  const saved=value as {brief:unknown;engine:string;model:string;board:unknown;usage:Receipt|null};
  if(saved.model!==job.model||saved.engine!==job.brief.engine||
     !sameSource(saved.brief,job.brief))
    throw new Error('已保存的导演稿与创作要求不一致');
  return {board:readBoard(saved.board,job.brief.seconds),usage:saved.usage};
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
  const text=alternative?readingPause(spokenText(line)):spokenText(line);
  const key=voiceKey(job.voiceHash,text+(alternative?'#alt':''));
  const path=join(dir,key+'.wav');
  const cached=take(path);
  if(cached)return cached;
  if(job.sourceId){
    const original=take(join(movieDir(job.sourceId),'takes',key+'.wav'));
    if(original){
      writeFileSync(path+'.part',original);renameSync(path+'.part',path);
      return original;
    }
  }
  const {audio}=await synthesizeZipVoice({
    id:job.id+'-'+index,projectId:job.id,sceneId:'shot-'+(job.brief.story?index:Math.floor(index/2)),version:1,signature:key,
    model:ZIPVOICE_MODEL,text,voice:{voiceId:job.brief.voiceId!,speed:1},referenceHash:job.voiceHash,
    pricePer10k:0,status:'running',error:null,createdAt:job.createdAt,
  },store.voices);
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
  const health=await zipvoiceHealth();
  if(!health.configured)throw new Error(health.reason||'本地配音服务未启动');
  const {preflight,illustrate,finalize}=await import('./render.ts');
  await preflight();
  if(job.sourceId){
    update('plan',.05,'复用分镜与本机音色，不请求模型');
    const parent=inspect(store.detail(job.sourceId));
    if(parent.status!=='succeeded'||!parent.board||!sameSource(parent.brief,brief))
      throw new Error('原影片的分镜不可用，已停止本地重制');
    saveJson(plan,{brief,model,engine:brief.engine,board:readBoard(parent.board,brief.seconds),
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
  if(!brief.story&&!job.sourceId&&existsSync(corrected)){
    ({board,usage}=cachedBoard(JSON.parse(readFileSync(corrected,'utf8')),job));
  }else if(!brief.story&&!job.sourceId&&(reason||existsSync(editPath))){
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
  const lines=board.shots.flatMap(s=>s.lines);
  writeFileSync(join(dir,'script.txt'),[board.title,board.summary,'',
    ...board.shots.flatMap((s,i)=>s.stage?
      [(i+1)+'. '+s.title+' · '+locations[s.stage.set],cast[s.stage.speaker]+'　'+s.lines[0],'']:
      [(i+1)+'. '+s.title,...s.lines,''])].join('\r\n'),'utf8');
  const raws:Buffer[]=[];
  const localASR=await asrConfig();
  const listening={checked:0,retakes:0,replaced:0,reviewLines:[] as number[]};
  for(const [i,line] of lines.entries()){
    update('voice',.12+.33*i/lines.length,'本地配音 '+(i+1)+' / '+lines.length+' · '+line);
    const first=await dub(job,store,takes,line,i);
    if(!localASR.configured){raws.push(first);continue}
    const choice=await review(spokenText(line),first,recognizeTake,async()=>{
      update('voice',.12+.33*i/lines.length,'正在复听并重录第 '+(i+1)+' 句');
      return dub(job,store,takes,line,i,true);
    });
    if(choice.checked)listening.checked++;
    if(choice.retaken)listening.retakes++;
    if(choice.replaced)listening.replaced++;
    if(choice.needsReview)listening.reviewLines.push(i+1);
    raws.push(choice.audio);
  }
  update('cut',.45,'按实录时长对齐口播、字幕和动作');
  const voices=brief.story?raws.map((wav,i)=>pcmWav(castVoice(wavInfo(wav).pcm,board.shots[i].stage!.speaker))):raws;
  const total=voices.reduce((sum,wav)=>sum+wavInfo(wav).durationSeconds,0);
  const speed=brief.story?Math.max(1,Math.min(1.24,Math.ceil(total/13.95*1000)/1000)):chooseSpeed(total,brief.seconds);
  const pcm:Buffer[]=[];
  for(const wav of voices)pcm.push(wavInfo(await adjustSpeech(wav,speed)).pcm);
  const film=layout(board,pcm.map(buf=>buf.length/48000),brief.seconds);
  if(brief.story)film.shots.forEach((s,i)=>{s.lip=lipSync(pcm[i])});
  saveJson(join(dir,'timeline.json'),film);
  writeFileSync(join(dir,'captions.srt'),asSrt(film.captions),'utf8');
  update('cut',.48,'混合对白、配乐和动作音效');
  writeFileSync(join(dir,'mix.s16le'),mix(film,pcm));
  update('render',.50,'正在绘制像素场景与封面');
  let last=0;
  try{
    await illustrate(dir,film,p=>{
      if(Date.now()-last<650&&p<1)return;
      last=Date.now();
      update('render',.50+p*.45,'渲染动画 · '+Math.floor(p*100)+'%');
    });
  }catch(error){
    console.error('Pixel render',error instanceof Error?error.message.slice(0,650):'unknown');
    throw new Error('像素动画渲染失败，请检查本机资源和渲染日志后继续');
  }
  update('check',.955,'合成音画，解码核验每一帧并生成分镜图');
  try{
    const report=await finalize(dir,film,speed);
    saveJson(join(dir,'quality.json'),{...report,listening});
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
