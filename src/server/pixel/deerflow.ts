import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import type {Receipt} from '../../shared/pixel.ts';

const image='ghcr.io/bytedance/deer-flow-backend@sha256:f7c646f0ea6cf00a6b4825343f62d53126002427d18cc129b174e53883970a81';
type Response={value:unknown;usage:Receipt|null};

export function runDirector(prompt:string,model:string,check=false):Promise<Response> {
  const script=resolve('tools/pixel/director.py').replaceAll('\\','/');
  const args=['run','--rm','-i','--pull','never','--network',check?'none':'bridge',
    '--read-only','--tmpfs','/tmp:rw,nosuid,nodev,size=256m','--cap-drop','ALL','--security-opt','no-new-privileges',
    '--env','HOME=/tmp','--env','XDG_CACHE_HOME=/tmp/cache','--env','PYTHONDONTWRITEBYTECODE=1',
    '--env','PYTHONPATH=/app/backend','-w','/app/backend',
    '--mount','type=bind,source='+script+',target=/film/director.py,readonly',
    '--entrypoint','/app/backend/.venv/bin/python',image,'-B','-X','utf8','/film/director.py',...(check?['--check']:[])];
  return new Promise((done,fail)=>{
    const child=spawn('docker',args,{windowsHide:true,timeout:170000});
    let output='';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',part=>{output+=part;if(output.length>600000)child.kill()});
    if(check)child.stderr.pipe(process.stderr,{end:false});else child.stderr.resume();
    child.stdin.on('error',()=>{});
    child.on('error',()=>fail(new Error('未能启动 Docker，请启动 Docker Desktop 并检查 DeerFlow 镜像')));
    child.on('close',code=>{
      try{
        const result=JSON.parse(output.split(/\r?\n/).find(line=>line.startsWith('FILM '))!.slice(5));
        if(check&&result.checked&&result.calls===1)return done({value:true,usage:null});
        if(!code&&result.value&&result.calls===1){
          const p=result.usage?.input_tokens,c=result.usage?.output_tokens;
          const usage=Number.isSafeInteger(p)&&p>=0&&Number.isSafeInteger(c)&&c>=0?{promptTokens:p,completionTokens:c}:null;
          return done({value:result.value,usage});
        }
        if(/^[a-zA-Z]{3,40}(Error|Exception)$/.test(result.failure))
          return fail(new Error('DeerFlow 导演未完成分镜（'+result.failure+'），请检查模型用量后再试'));
      }catch{/* Unstructured Docker output is private. */}
      fail(new Error('DeerFlow 未能返回分镜，请检查 Docker、导演镜像和模型用量'));
    });
    child.stdin.end(check?'':JSON.stringify({prompt,model,key:process.env.DEEPSEEK_API_KEY?.trim()}));
  });
}
