import {legacySpeech,readSpeech} from '../../../../shared/local-speech.ts';
import {checkedSpeechConfig} from '../../../../server/providers/tts/index.ts';
import {sameScript} from '../../../../shared/pixel.ts';
import {getStore} from '../../../../server/db/index.ts';
import {errorResponse,localMutation,boundedBody} from '../../../../server/http.ts';
import {PixelStore} from '../../../../server/pixel/store.ts';
import {inspect} from '../../../../server/pixel/files.ts';

export const runtime='nodejs';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function GET(_request:Request,{params}:Context){
  try{
    const {id}=await params;
    const store=new PixelStore(getStore());
    const movie=store.detail(id);
    const versions=store.list().filter(m=>sameScript(m.brief,movie.brief))
      .map(v=>({id:v.id,version:v.version,status:v.status,provider:(v.brief.speech??legacySpeech).provider})).reverse();
    return Response.json({...inspect(movie),version:versions.find(v=>v.id===id)?.version,versions},{headers:{'Cache-Control':'private, no-store'}});
  }catch(err){return errorResponse(err)}
}
export async function POST(req:Request,{params}:Context){
  try{
    localMutation(req,512);
    const {id}=await params;
    const body=req.body?JSON.parse((await boundedBody(req,512)).toString('utf8')):{};
    if(body?.action==='remaster'&&Object.keys(body).every(k=>k==='action'||k==='speech')){
      const speech=body.speech===undefined?undefined:readSpeech(body.speech);
      if(speech){
        const config=await checkedSpeechConfig(speech.provider);
        if(!config.configured)throw new Error(config.reason||'本地配音未就绪');
      }
      return Response.json(new PixelStore(getStore()).remaster(id,speech),{status:202});
    }
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='polish')||
       (body.polish!==undefined&&typeof body.polish!=='boolean'))throw new Error('无效的恢复选项');
    return Response.json(new PixelStore(getStore()).resume(id,body.polish===true),{status:202});
  }catch(err){return errorResponse(err)}
}
