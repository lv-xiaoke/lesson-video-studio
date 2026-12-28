import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {FPS} from '../../shared/pixel.ts';

// Anonymous ZeroGPU Space only. No environment keys, user-supplied endpoints,
// paid fallback, automatic resubmission or image/video inputs.
const origin='https://lightricks-ltx-video-distilled.hf.space';
const queue=origin+'/gradio_api/queue';
const negative='low quality, blurred, excessive flicker, subtitles, garbled text, extra limbs, deformed, duplicate characters, watermark';
const metadataLimit=1024*1024;
const videoLimit=64*1024*1024;
const quota='LTX 免费额度不足或访客限流。可稍后手动再试，或导入本机视频。';
class DemoError extends Error {}

async function request(url:string,signal:AbortSignal,body?:object){
  const res=await fetch(url,{
    signal,credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
    ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  });
  if(!res.ok||!res.body){
    await res.body?.cancel().catch(()=>{});
    if(res.status===429)throw new DemoError(quota);
    if([401,402,403].includes(res.status))throw new DemoError('LTX 访客入口已限制访问，已停止生成。可改用本机视频。');
    throw new DemoError('LTX 免费演示暂时不可用，请稍后手动再试。');
  }
  return res;
}

async function* bounded(response:Response,limit:number){
  const reader=response.body!.getReader();
  const tooBig=new DemoError('LTX 返回内容过大，已停止接收。');
  try{
    if(Number(response.headers.get('content-length'))>limit)throw tooBig;
    let length=0;
    while(true){
      const {value,done}=await reader.read();
      if(done)return;
      length+=value.byteLength;
      if(length>limit)throw tooBig;
      yield value;
    }
  }finally{await reader.cancel().catch(()=>{})}
}
async function bytes(response:Response,limit:number){
  const parts:Uint8Array[]=[];
  for await(const chunk of bounded(response,limit))parts.push(chunk);
  return Buffer.concat(parts);
}
async function metadata(response:Response){
  return JSON.parse((await bytes(response,metadataLimit)).toString('utf8'));
}

// Gradio's function index changes when the author reorders controls. Resolve
// the named endpoint each time and stop if the expected input layout changed.
async function textFunction(signal:AbortSignal){
  const config=await metadata(await request(origin+'/config',signal));
  type Dependency={id:number;api_name:string;inputs:unknown[]};
  const fn=config.dependencies?.find((d:Dependency)=>d.api_name==='text_to_video');
  if(!Number.isSafeInteger(fn?.id)||fn.id<0||fn.inputs?.length!==13)
    throw new DemoError('LTX 免费演示的参数已变更，未提交生成请求。');
  return fn.id as number;
}

async function* messages(response:Response){
  const decoder=new TextDecoder();
  let buffer='';
  for await(const chunk of bounded(response,metadataLimit)){
    buffer+=decoder.decode(chunk,{stream:true});
    const lines=buffer.split('\n');
    buffer=lines.pop()!;
    for(const line of lines)if(line.startsWith('data:'))yield JSON.parse(line.slice(5));
  }
  buffer+=decoder.decode();
  if(buffer.startsWith('data:'))yield JSON.parse(buffer.slice(5));
}
function downloadUrl(value:unknown){
  if(typeof value==='string'){
    const url=new URL(value,origin);
    if(url.origin===origin&&!url.username&&!url.password&&/^\/(?:gradio_api\/)?file=/.test(url.pathname))return url.href;
  }
  throw new DemoError('LTX 未返回同站视频文件，已停止下载。');
}
async function result(response:Response,eventId:string){
  for await(const msg of messages(response)){
    if(msg.event_id&&msg.event_id!==eventId)continue;
    if(msg.msg==='queue_full')throw new DemoError(quota);
    if(msg.msg!=='process_completed')continue;
    if(msg.success!==true){
      if(/quota|rate limit|daily limit/i.test(String(msg.output?.error)+' '+String(msg.output?.title)))throw new DemoError(quota);
      throw new DemoError('LTX 免费生成失败，原镜头已保留。可改用本机视频。');
    }
    const file=msg.output?.data?.[0];
    return downloadUrl(file?.video?.url??file?.url);
  }
  throw new DemoError('LTX 排队中断，没有拿到结果。请稍后手动再试。');
}

export async function generateLtx(input:{prompt:string;seed:number;frames:number},file:string):Promise<void>{
  const {prompt,seed,frames}=input;
  if(typeof prompt!=='string'||!prompt.trim()||prompt.length>2000||!Number.isInteger(seed)||seed<0||seed>0xffffffff||
      !Number.isSafeInteger(frames)||frames<1)throw new Error('请检查镜头提示词、随机种子与时长');
  // LTX generates 8n+1 frames. Round up when possible to avoid a short tail.
  const seconds=Math.max(.3,Math.min(8.5,(Math.ceil((frames-1)/8)*8+1)/FPS));
  const signal=AbortSignal.timeout(210_000);
  let video:Buffer;
  try{
    const fn_index=await textFunction(signal);
    const session_hash=randomUUID().replaceAll('-','');
    const joined=await metadata(await request(queue+'/join',signal,{
      fn_index,session_hash,event_data:null,trigger_id:null,
      data:[prompt.trim(),negative,null,null,384,672,'text-to-video',seconds,9,seed,false,1,true]
    }));
    if(typeof joined.event_id!=='string'||!joined.event_id)throw new DemoError('LTX 访客请求未能进入队列。');
    const url=await result(await request(queue+'/data?session_hash='+session_hash,signal),joined.event_id);
    video=await bytes(await request(url,signal),videoLimit);
    if(video.length<12||video.toString('ascii',4,8)!=='ftyp')throw new DemoError('LTX 返回的视频格式无效。');
  }catch(error){
    if(error instanceof DemoError)throw error;
    if(signal.aborted)throw new Error('等待 LTX 免费生成超时，原镜头已保留。');
    throw new Error('无法连接 LTX 免费演示或响应异常。请检查网络，或导入本机视频。');
  }
  await writeFile(file,video,{flag:'wx'}).catch(()=>{throw new Error('无法保存生成结果，请检查可用磁盘空间。')});
}
