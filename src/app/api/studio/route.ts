import {getStore} from '../../../server/db/index.ts';
import {inspect} from '../../../server/pixel/files.ts';
import {StudioStore} from '../../../server/studio/store.ts';
import {handle,body,send} from '../../../server/studio/http.ts';
import {aiConfig} from '../../../server/providers/llm/deepseek.ts';
import {checkedSpeechConfig} from '../../../server/providers/tts/index.ts';
import {readSpeech} from '../../../shared/local-speech.ts';
import {objectOf,validId,type TrashKind} from '../../../shared/reference.ts';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(){
  return handle(()=>send(new StudioStore(getStore()).library()));
}
export async function POST(req:Request){
  return handle(async()=>{
    const store=new StudioStore(getStore());
    const input=objectOf(await body(req),['action','id','revision','kind','brief','board','changes']);
    const {action,id,revision}=input;
    if(action==='draft'||action==='write'){
      const brief=store.brief(input.brief);
      const model=aiConfig();
      if(action==='write'&&!model.configured)throw new Error('请配置 DeepSeek，或先手写分镜');
      if(action==='draft'&&!input.board)throw new Error('请先填写分镜');
      return send(store.newDraft(brief,model.model,action==='draft'?input.board:undefined),action==='draft'?201:202);
    }
    if(!validId(id))throw new Error('无效的工作台条目');
    if(action==='remove'||action==='restore'){
      if(!['movie','draft','reference','export'].includes(String(input.kind))||typeof input.kind!=='string')throw new Error('请指定条目类型');
      const kind=input.kind as TrashKind;
      if(action==='remove')return send(store.remove(kind,id));
      store.restore(kind,id);return send({restored:true});
    }
    if(action==='copyBoard'){
      const movie=inspect(store.pixels.detail(id));
      if(!movie.board||movie.brief.story||movie.status!=='succeeded')throw new Error('仅支持复制已完成的知识短片分镜');
      return send(store.newDraft(movie.brief,movie.model,movie.board),201);
    }
    if(action==='editReference')return send(store.editReference(id,input.changes));
    if(action==='retryReference')return send(store.retryReference(id),202);
    if(action==='editDraft')return send(store.editDraft(id,input.changes));
    if(action==='produce'){
      const draft=store.draft(id);
      const speech=await checkedSpeechConfig(readSpeech(draft.brief.speech).provider);
      if(!speech.configured)throw new Error(speech.reason||'本地配音未就绪');
      return send(store.approve(id,revision),202);
    }
    throw new Error('请指定要执行的操作');
  });
}
