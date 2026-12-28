import {getStore} from '../../../../../../server/db/index.ts';
import {errorResponse} from '../../../../../../server/http.ts';
import {streamAsset} from '../../../../../../server/pixel/files.ts';
import {HybridStore} from '../../../../../../server/hybrid/store.ts';

export const runtime='nodejs';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string;jobId:string}>};

export async function GET(req:Request,{params}:Context){
  try{
    const {id,jobId}=await params;
    const {job,path}=new HybridStore(getStore()).file(id,jobId);
    return streamAsset(req,path,'video/mp4','hybrid.mp4',job.name);
  }catch(e){return errorResponse(e)}
}
export const HEAD=GET;
