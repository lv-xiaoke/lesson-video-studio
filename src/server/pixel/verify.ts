import {FPS,type Film,type Report} from '../../shared/pixel.ts';

type Stream={
  codec_type:string;codec_name:string;duration?:string;width?:number;height?:number;
  nb_frames?:string;avg_frame_rate?:string;sample_rate?:string;channels?:number;
};
export function verify(streams:Stream[],luma:Buffer,film:Film,bytes:number,speed:number):Report{
  const v=streams.find(s=>s.codec_type==='video'),a=streams.find(s=>s.codec_type==='audio');
  const seconds=film.frames/FPS;
  const durationOK=(s:Stream)=>Math.abs(Number(s.duration)-seconds)<.055;
  if(!v||v.codec_name!=='h264'||v.width!==1920||v.height!==1080||!durationOK(v)||
    v.avg_frame_rate!==FPS+'/1'||Number(v.nb_frames)!==film.frames)
    throw new Error('画面尺寸、时长或帧数校验未通过');
  if(!a||a.codec_name!=='aac'||a.channels!==2||a.sample_rate!=='48000'||!durationOK(a))
    throw new Error('配音轨时长、声道或采样率校验未通过');
  if(luma.length!==film.frames*16*9||!bytes)throw new Error('画面未完整解码');
  let blackFrames=0;
  for(let k=0;k<luma.length;k+=144){
    if(luma.subarray(k,k+144).every(px=>px<12)) blackFrames++;
  }
  if(blackFrames)throw new Error('合成片段中检测到黑帧');
  return {frames:film.frames,seconds,width:v.width,height:v.height,sampleRate:Number(a.sample_rate),
    bytes,blackFrames,voiceCount:film.captions.length,sceneCount:film.shots.length,speed};
}
