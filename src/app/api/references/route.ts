import {getStore} from '../../../server/db/index.ts';
import {StudioStore} from '../../../server/studio/store.ts';
import {importExisting,importUpload} from '../../../server/studio/media.ts';
import {handle,body,send} from '../../../server/studio/http.ts';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(req:Request){
  return handle(async()=>{
    const store=new StudioStore(getStore());
    const sample=req.headers.has('x-video-name')?await importUpload(store,req):importExisting(store,await body(req));
    return send(sample,sample.status==='ready'?200:202);
  });
}
