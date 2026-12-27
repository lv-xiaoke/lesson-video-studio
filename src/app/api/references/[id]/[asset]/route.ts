import {getStore} from '../../../../../server/db/index.ts';
import {StudioStore} from '../../../../../server/studio/store.ts';
import {refAsset} from '../../../../../server/studio/media.ts';
import {handle} from '../../../../../server/studio/http.ts';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:Request,{params}:{params:Promise<{id:string;asset:string}>}){
  const {id,asset}=await params;
  return handle(()=>refAsset(req,new StudioStore(getStore()),id,asset));
}
export const HEAD=GET;
