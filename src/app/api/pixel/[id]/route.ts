import {sameSource} from '../../../../shared/pixel.ts';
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
    const versions=store.list().filter(m=>sameSource(m.brief,movie.brief))
      .map(v=>({id:v.id,status:v.status})).reverse();
    return Response.json({...inspect(movie),versions},{headers:{'Cache-Control':'private, no-store'}});
  }catch(err){return errorResponse(err)}
}
export async function POST(req:Request,{params}:Context){
  try{
    localMutation(req,128);
    const {id}=await params;
    const body=req.body?JSON.parse((await boundedBody(req,128)).toString('utf8')):{};
    if(body?.action==='remaster'&&Object.keys(body).length===1)
      return Response.json(new PixelStore(getStore()).remaster(id),{status:202});
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='polish')||
       (body.polish!==undefined&&typeof body.polish!=='boolean'))throw new Error('无效的恢复选项');
    return Response.json(new PixelStore(getStore()).resume(id,body.polish===true),{status:202});
  }catch(err){return errorResponse(err)}
}
