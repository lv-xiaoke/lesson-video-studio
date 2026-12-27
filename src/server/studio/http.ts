import {boundedBody,errorResponse,localMutation} from '../http.ts';
export const send=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function body(req:Request){
  localMutation(req,96*1024);
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Error('请提交 JSON 参数');
  return JSON.parse((await boundedBody(req,96*1024)).toString('utf8')) as unknown;
}
export async function handle(fn:()=>Response|Promise<Response>){
  try{return await fn()}
  catch(error){
    if(error instanceof SyntaxError||error instanceof URIError||error instanceof TypeError)
      return send({error:'不能读取请求，请检查输入或文件格式'},400);
    if(!(error instanceof Error)||'code' in error||/[\\/]|[\r\n]/.test(error.message))
      return send({error:'无法处理此项，请检查本机文件和可用空间'},400);
    return errorResponse(error);
  }
}
