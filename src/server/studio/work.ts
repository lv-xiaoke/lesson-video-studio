import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {managedPath} from '../storage/index.ts';
import {saveJson} from '../pixel/files.ts';
import {directFilm} from '../pixel/direct.ts';
import {failureMessage} from '../pixel/produce.ts';
import type {Receipt} from '../../shared/pixel.ts';
import type {StudioStore} from './store.ts';
import {analyze} from './analysis.ts';

export async function workStudio(studio:StudioStore){
  const sample=studio.claimReference();
  if(sample){
    try{studio.completeReference(sample.ref.id,await analyze(sample,studio))}
    catch(error){studio.failReference(sample.ref.id,failureMessage(error))}
  }
  const draft=studio.claimDraft();
  if(draft){
    let usage:Receipt|null=null;
    try{
      const dir=managedPath('drafts/'+draft.id);
      mkdirSync(dir,{recursive:true});
      const result=await directFilm(draft.brief,draft.model,undefined,receipt=>{
        usage=receipt.usage;
        saveJson(join(dir,'reply.json'),receipt);
      });
      studio.finishDraft(draft.id,result.board,result.usage);
    }catch(error){
      studio.failDraft(draft.id,failureMessage(error)+'。未自动重新请求。',usage);
    }
  }
  return !!sample||!!draft;
}
