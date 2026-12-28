import {getStore} from '../../../../../server/db/index.ts';
import {boundedBody,errorResponse,localMutation} from '../../../../../server/http.ts';
import {HybridStore} from '../../../../../server/hybrid/store.ts';
import {object} from '../../../../../server/hybrid/validation.ts';
import {uploadLimit} from '../../../../../shared/hybrid.ts';

export const runtime='nodejs';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};

export async function GET(_:Request,{params}:Context){
  try{
    const {id}=await params;
    return Response.json(new HybridStore(getStore()).state(id),{headers:{'Cache-Control':'private, no-store'}});
  }catch(e){return errorResponse(e)}
}
export async function POST(req:Request,{params}:Context){
  try{
    const binary=req.headers.get('content-type')==='application/octet-stream';
    const limit=binary?uploadLimit:256*1024;
    localMutation(req,limit);
    const {id}=await params;
    const store=new HybridStore(getStore());
    if(binary){
      const query=new URL(req.url).searchParams;
      const key=query.get('shot');
      if(!key||!/^\d+$/.test(key))throw new Error('请选择导入镜头');
      const job=store.enqueue(id,{action:'import',shot:Number(key),name:query.get('name')},await boundedBody(req,limit));
      return Response.json(job,{status:202});
    }
    if(req.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Error('请发送 JSON 参数');
    const raw=object(JSON.parse((await boundedBody(req,limit)).toString('utf8')));
    if(raw.action==='save')return Response.json(store.save(id,raw),{status:201});
    return Response.json(store.enqueue(id,raw),{status:202});
  }catch(e){return errorResponse(e)}
}
