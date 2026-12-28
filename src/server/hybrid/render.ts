import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {constants} from 'node:fs';
import {copyFile, stat, unlink} from 'node:fs/promises';
import {availableParallelism} from 'node:os';
import {join, resolve} from 'node:path';
import {promisify} from 'node:util';
import type {ClipSource, LocalShot, ShotEdit} from '../../shared/hybrid.ts';
import {FPS, type Film} from '../../shared/pixel.ts';
import {verify} from '../pixel/verify.ts';

const exec=promisify(execFile);
type Progress=(fraction:number)=>void;
type Material=Record<string,{path:string; frames:number}>;

let bundled:Promise<string>|undefined;
function renderer() {
  bundled ??= bundle({entryPoint:resolve('src/video/hybrid/index.tsx')})
    .catch(error=>{bundled=undefined; throw error});
  return bundled;
}

async function draw(serveUrl:string, id:'LocalTake'|'HybridMovie', inputProps:Record<string,unknown>,
  outputLocation:string, progress:Progress) {
  const common={
    serveUrl,inputProps,logLevel:'error' as const,
    onBrowserDownload:()=>{throw new Error('缺少本机渲染浏览器，请先检查 Remotion 环境')},
  };
  const composition=await selectComposition({...common,id});
  await renderMedia({...common,composition,outputLocation,overwrite:false,
    codec:'h264',muted:true,crf:16,pixelFormat:'yuv420p',imageFormat:'png',
    concurrency:Math.max(1,Math.min(4,Math.floor(availableParallelism()/2))),
    onProgress:({progress:p})=>progress(p*.94)});
}

async function streams(file:string) {
  const {stdout}=await exec('ffprobe',['-v','error','-show_streams','-of','json',file],
    {windowsHide:true,timeout:20_000});
  return JSON.parse(stdout).streams;
}

export async function renderLocalShot(dir:string, film:Film, index:number, params:LocalShot, progress:Progress) {
  const shot=film.shots[index];
  if(!shot) throw new Error('没有找到需要生成的分镜');
  // Build a fresh generic scene. Inherited stage, demonstration and diagram
  // cues would override the selected action or display stale text.
  const take:Film={title:params.title,summary:'',frames:shot.frames,captions:[],
    shots:[{...params,lines:[''],camera:shot.camera,from:0,frames:shot.frames,
      first:shot.first,second:shot.second,hit:shot.hit,reveal:shot.reveal}]};
  const output=join(dir,'film.mp4');
  await draw(await renderer(),'LocalTake',{film:take},output,progress);
  const tracks=await streams(output);
  if(tracks.length!==1||tracks[0].codec_type!=='video'||tracks[0].codec_name!=='h264'||
    tracks[0].avg_frame_rate!==FPS+'/1'||Number(tracks[0].nb_frames)!==shot.frames)
    throw new Error('本机生成的镜头未通过帧数和格式检查');
  progress(1);
}

async function ffmpeg(args:string[]) {
  const {stdout}=await exec('ffmpeg',['-nostdin','-n','-v','error','-xerror',...args],
    {encoding:'buffer',windowsHide:true,timeout:180_000,maxBuffer:8*1024*1024});
  return stdout;
}

export async function renderHybrid(dir:string, film:Film, edits:ShotEdit[], clips:Material,
  original:string, progress:Progress) {
  const serveUrl=await renderer();
  const staged:Record<string,ClipSource>=Object.create(null);
  const visual=join(dir,'picture.mp4'), output=join(dir,'film.mp4');
  try {
    // Only individual normalized MP4s go into Remotion's temporary bundle.
    // Neither the application's public directory nor the input movie is exposed.
    for(const {clipId,layout} of edits) {
      if(layout==='original') continue;
      if(!clipId||!Object.hasOwn(clips,clipId)) throw new Error('选用的镜头素材不可用');
      if(staged[clipId]) continue;
      const src='take-'+randomUUID()+'.mp4';
      const clip=clips[clipId];
      await copyFile(clip.path,join(serveUrl,'public',src),constants.COPYFILE_EXCL);
      staged[clipId]={src,frames:clip.frames};
    }
    await draw(serveUrl,'HybridMovie',{film,edits,clips:staged},visual,progress);
  } finally {
    for(const clip of Object.values(staged)) await unlink(join(serveUrl,'public',clip.src));
  }
  // Preserve the exact narration / sound mix. No clip sound or new voices.
  await ffmpeg(['-i',visual,'-i',original,'-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart',output]);
  progress(.97);
  const luma=await ffmpeg(['-i',output,'-map','0:v:0','-vf','scale=16:9:flags=area,format=gray',
    '-f','rawvideo','pipe:1','-map','0:a:0','-f','null','-']);
  verify(await streams(output),luma,film,(await stat(output)).size,1);
  await unlink(visual);
  progress(1);
}
