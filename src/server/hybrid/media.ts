import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {constants,copyFile,open,unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {promisify} from 'node:util';
import {FPS} from '../../shared/pixel.ts';
import {uploadLimit} from '../../shared/hybrid.ts';

const run=promisify(execFile);
const maxSeconds=120;
const maxPixels=8192*4320;

function localPath(path:string){
  const file=resolve(path);
  if(/^[\\/]{2}/.test(path)||/^[\\/]{2}/.test(file))throw new Error('请使用本机文件');
  return file;
}

// The upload is untrusted. Pin a container from its bytes instead of allowing
// FFmpeg to auto-open playlists or references supplied by a renamed file.
async function videoInput(file:string){
  const input=await open(file,'r').catch(()=>{throw new Error('找不到该镜头的本机文件')});
  const header=Buffer.alloc(12);
  try{
    const stat=await input.stat();
    if(!stat.isFile()||stat.size<header.length||stat.size>uploadLimit)throw new Error('镜头文件为空或超过 200 MiB');
    await input.read(header,0,header.length,0);
  }finally{await input.close()}
  const demux=header.readUInt32BE()===0x1a45dfa3?'matroska':
    ['ftyp','moov','mdat','wide','free','skip'].includes(header.toString('ascii',4,8))?'mov':null;
  if(!demux)throw new Error('请选择 MP4、MOV、M4V、WebM 或 MKV 视频');
  return ['-protocol_whitelist','file','-f',demux,'-i',file];
}

type VideoInfo={width:number;height:number;duration?:string;nb_frames?:string;avg_frame_rate?:string;codec_name?:string;pix_fmt?:string};
async function probe(input:string[]){
  try{
    const {stdout}=await run('ffprobe',['-v','error',...input,'-select_streams','V:0','-show_entries',
      'format=duration:stream=width,height,duration,nb_frames,avg_frame_rate,codec_name,pix_fmt','-of','json'],
      {windowsHide:true,timeout:20_000,maxBuffer:256*1024});
    const info=JSON.parse(stdout) as {streams?:VideoInfo[];format?:{duration?:string}};
    const video=info.streams?.[0];
    if(!video)throw new Error();
    return {video,seconds:Number(video.duration??info.format?.duration)};
  }catch{throw new Error('无法读取有效视频轨，请检查文件是否完整和 FFprobe 是否可用')}
}

export async function prepareClip(source:string,target:string):Promise<{frames:number;width:number;height:number}>{
  const input=await videoInput(localPath(source));
  const {video,seconds}=await probe(input);
  // Recorder-created WebM files often omit duration. The frame cap below
  // detects an overlong stream even if its container gave no useful duration.
  if(seconds>maxSeconds)throw new Error('请使用不超过 120 秒的视频');
  if(!video.width||!video.height||Math.max(video.width,video.height)>8192||video.width*video.height>maxPixels)
    throw new Error('视频分辨率过高或无效，请先缩小画面');
  const output=localPath(target);
  const temp=output+'.'+randomUUID()+'.mp4';
  // Preserve the display aspect ratio when converting anamorphic input to square pixels.
  const height='min(ih,min(1920,1920/dar))';
  const filter="setpts=PTS-STARTPTS,fps="+FPS+",scale='max(2,2*trunc("+height+"*dar/2))':'max(2,2*trunc("+height+"/2))',setsar=1";
  try{
    await run('ffmpeg',['-nostdin','-n','-v','error','-xerror','-threads','2','-max_pixels',String(maxPixels),...input,
      '-map','0:V:0','-an','-sn','-dn','-map_metadata','-1','-map_chapters','-1','-frames:v',String(maxSeconds*FPS+1),
      '-vf',filter,'-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-threads','3',
      '-g',String(FPS),'-maxrate','10M','-bufsize','20M','-movflags','+faststart',temp],
      {windowsHide:true,timeout:180_000,maxBuffer:512*1024});
    const {video:result}=await probe(await videoInput(temp));
    const frames=Number(result.nb_frames);
    if(frames>maxSeconds*FPS)throw new RangeError();
    if(!Number.isInteger(frames)||frames<1||result.codec_name!=='h264'||
       result.avg_frame_rate!==FPS+'/1'||result.pix_fmt!=='yuv420p')throw new Error();
    await copyFile(temp,output,constants.COPYFILE_EXCL);
    return {frames,width:result.width,height:result.height};
  }catch(error){
    if(error instanceof RangeError)throw new Error('请使用不超过 120 秒的视频');
    throw new Error('本机镜头转码失败，请检查 FFmpeg、视频格式和可用磁盘空间');
  }
  finally{await unlink(temp).catch(()=>{})}
}
