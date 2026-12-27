import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {movieDir} from '../../../server/pixel/files.ts';
import {getStore} from '../../../server/db/index.ts';
import {boundedBody,errorResponse,localMutation} from '../../../server/http.ts';
import {PixelStore} from '../../../server/pixel/store.ts';
import {aiConfig} from '../../../server/providers/llm/deepseek.ts';
import {readSpeech} from '../../../shared/local-speech.ts';
import {checkedSpeechConfig} from '../../../server/providers/tts/index.ts';
import {StudioStore} from '../../../server/studio/store.ts';
import {type HomeInfo} from '../../../shared/pixel.ts';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
  try{
    const studio=new PixelStore(getStore());
    const {model,configured}=aiConfig();
    const movies=studio.list().map(m=>m.status==='failed'?{...m,
      resumeLocal:existsSync(join(movieDir(m.id),'reply.json'))||existsSync(join(movieDir(m.id),'director.json'))
    }:m);
    const data:HomeInfo={movies,voices:studio.voiceOptions(),model,configured};
    return Response.json(data,{headers:{'Cache-Control':'private, no-store'}});
  }catch{return Response.json({error:'暂时无法读取像素短片和本机音色'},{status:500})}
}
export async function POST(request:Request){
  try{
    localMutation(request,8192);
    if(request.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Error('请提交 JSON 格式的创作要求');
    const brief=new StudioStore(getStore()).brief(JSON.parse((await boundedBody(request,8192)).toString('utf8')));
    const {model,configured}=aiConfig();
    if(!configured)throw new Error('请先配置 DeepSeek 密钥并重启工作台');
    const speech=await checkedSpeechConfig(readSpeech(brief.speech).provider);
    if(!speech.configured)throw new Error(speech.reason||'本地配音未就绪');
    const movie=new PixelStore(getStore()).enqueue(brief,model);
    return Response.json(movie,{status:202});
  }catch(err){return errorResponse(err instanceof SyntaxError?new Error('创作要求格式不正确'):err)}
}
