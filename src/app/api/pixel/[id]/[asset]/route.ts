import {getStore} from '../../../../../server/db/index.ts';
import {errorResponse} from '../../../../../server/http.ts';
import {PixelStore} from '../../../../../server/pixel/store.ts';
import {deliver} from '../../../../../server/pixel/files.ts';

export const runtime='nodejs';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string;asset:string}>};
export async function GET(req:Request,{params}:Context){
  try{
    const {id,asset}=await params;
    const movie=new PixelStore(getStore()).detail(id);
    return deliver(req,movie,asset);
  }catch(err){return errorResponse(err)}
}
export const HEAD=GET;
