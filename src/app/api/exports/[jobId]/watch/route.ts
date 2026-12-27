import {getStore} from '../../../../../server/db/index.ts';
import {NotFoundError} from '../../../../../server/db/store.ts';
import {streamMedia} from '../../../../../server/studio/media.ts';
import {handle} from '../../../../../server/studio/http.ts';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:Request,{params}:{params:Promise<{jobId:string}>}){
  const {jobId}=await params;
  return handle(()=>{
    const job=getStore().job(jobId);
    if(!job?.output||job.status!=='succeeded')throw new NotFoundError('找不到已完成的课程导出');
    return streamMedia(req,job.output,'video/mp4');
  });
}
export const HEAD=GET;
