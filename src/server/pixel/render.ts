import {bundle} from '@remotion/bundler';
import {openBrowser,renderMedia,renderStill,selectComposition} from '@remotion/renderer';
import {execFile} from 'node:child_process';
import {availableParallelism} from 'node:os';
import {join,resolve} from 'node:path';
import {promisify} from 'node:util';
import {existsSync,statSync,unlinkSync} from 'node:fs';
import type {Film} from '../../shared/pixel.ts';
import {verify} from './verify.ts';
import {storyFrame} from '../../shared/noodle.ts';

const call=promisify(execFile);
let bundled:Promise<string>|undefined;
export async function preflight(){
  for(const bin of ['ffmpeg','ffprobe']){
    try{await call(bin,['-version'],{windowsHide:true,timeout:10000})}
    catch{throw new Error('找不到 '+bin+'，请安装 FFmpeg 并重启工作台')}
  }
  if(!existsSync(resolve('src/video/pixel/index.tsx')))throw new Error('没有找到像素动画模板');
  try{
    const browser=await openBrowser('chrome',{logLevel:'error'});
    await browser.close({silent:true});
  }catch{throw new Error('无法启动渲染浏览器，请检查 Remotion 的 Chrome Headless Shell')}
}

async function runFfmpeg(args:string[]){
  const result=await call('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-xerror','-y',...args],
    {encoding:'buffer',windowsHide:true,timeout:180000,maxBuffer:8*1024*1024});
  return result.stdout;
}
export async function illustrate(dir:string,film:Film,progress:(p:number)=>void){
  bundled??=bundle({entryPoint:resolve('src/video/pixel/index.tsx')}).catch(error=>{bundled=undefined;throw error});
  const serveUrl=await bundled;
  const browser=await openBrowser('chrome',{logLevel:'error'});
  try{
    const inputProps={film,poster:false};
    const common={serveUrl,inputProps,puppeteerInstance:browser,logLevel:'error' as const};
    const composition=await selectComposition({...common,id:'PixelStory'});
    const cover={...common,inputProps:{film,poster:true}};
    const poster=await selectComposition({...cover,id:'PixelStory'});
    await renderStill({...cover,composition:poster,frame:0,
      output:join(dir,'poster.png'),imageFormat:'png',overwrite:true});
    const concurrency=Math.max(1,Math.min(4,Math.floor(availableParallelism()/2)));
    await renderMedia({...common,composition,codec:'h264',muted:true,crf:16,pixelFormat:'yuv420p',imageFormat:'png',
      outputLocation:join(dir,'animation.mp4'),concurrency,overwrite:true,onProgress:({progress:p})=>progress(p)});
  }finally{await browser.close({silent:true})}
}

export async function finalize(dir:string,film:Film,speed:number) {
  const source=join(dir,'animation.mp4'),output=join(dir,'film.mp4');
  const seconds=film.frames/30;
  await runFfmpeg(['-i',source,'-f','s16le','-ar','24000','-ac','2','-i',join(dir,'mix.s16le'),
    '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-ar','48000','-b:a','192k',
    '-t',String(seconds),'-movflags','+faststart',output]);
  const {stdout}=await call('ffprobe',['-v','error','-show_streams','-of','json',output],
    {windowsHide:true,timeout:20000});
  const luma=await runFfmpeg(['-i',output,'-map','0:v:0','-vf','scale=16:9:flags=area,format=gray','-f','rawvideo','pipe:1',
    '-map','0:a:0','-f','null','-']);
  const report=verify(JSON.parse(stdout).streams,luma,film,statSync(output).size,speed);
  const picks=film.shots.map(s=>'eq(n\\,'+(s.from+storyFrame(s))+')').join('+');
  await runFfmpeg(['-i',output,'-an','-vf','select='+picks+',scale=480:270:flags=lanczos,tile=3x'+Math.ceil(film.shots.length/3)+':color=0x142534',
    '-frames:v','1','-q:v','2',join(dir,'storyboard.jpg')]);
  // The final MP4 and individual takes survive. This file is a video-only intermediate.
  if(existsSync(source))unlinkSync(source);
  return report;
}
