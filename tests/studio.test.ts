import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ProjectStore} from '../src/server/db/store.ts';
import {PixelStore} from '../src/server/pixel/store.ts';
import {readBrief, readBoard, sameScript, type Brief} from '../src/shared/pixel.ts';
import {planFor, selectTraits, type Profile} from '../src/shared/reference.ts';

const base:Brief={prompt:'为什么网页第二次打开会更快？',seconds:45,engine:'deepseek'};
const profile:Profile={style:'science',structure:'contrast',accent:'#ffc878',
  starts:[0,4,7,11,14,17,22,25],seconds:30};
const sample={id:'621cd525-5ef4-4e69-8bca-c9440b7b5b54',title:'私有参考片名',profile};
test('keep only the selected traits, pin them independently, and retime the reference',()=>{
  for(let mask=0;mask<8;mask++){
    const selection={story:!!(mask&1),pace:!!(mask&2),art:!!(mask&4)};
    const reference=selectTraits(sample,selection);
    const input=readBrief({...base,...(reference?{reference}:{})});
    const plan=planFor(input);
    assert.equal(plan.count,selection.pace?12:8);
    assert.equal(plan.style,selection.art?'science':'pixel');
    assert.equal(plan.structure,selection.story?'contrast':'steps');
    assert.equal(Boolean(input.reference?.pace),selection.pace);
    assert.equal(Boolean(input.reference?.style),selection.art);
    assert.equal(Boolean(input.reference?.structure),selection.story);
    assert.equal(plan.frames.reduce((a,b)=>a+b),45*30);
    assert.ok(plan.frames.every(n=>n>=30));
    assert.equal(sameScript(input,base),!mask);
  }
  assert.deepEqual(planFor({...base,seconds:30,reference:selectTraits(sample,{pace:true,story:false,art:false})}).frames,[120,90,120,90,90,150,90,150]);
  for(const bad of [{pace:{seconds:4,starts:[0,1,1]}},{style:'url'},{accent:'red'},{story:'ignored'},{structure:'unknown'},{pace:{seconds:25,starts:[1,4,9]}}])
    assert.throws(()=>readBrief({...base,reference:{id:sample.id,title:sample.title,...bad}}));
});

import {randomUUID} from 'node:crypto';
import {StudioStore} from '../src/server/studio/store.ts';
import {directFilm,guidance} from '../src/server/pixel/direct.ts';
import {editingReason} from '../src/server/pixel/edit.ts';
import {examples,offlineBoard,previewFilm} from '../src/shared/storyboard.ts';
import {durations} from '../src/shared/pixel.ts';
import {artNames,storyNames,allTraits,type Analysis,type Structure} from '../src/shared/reference.ts';
import {fromMovie} from '../src/server/studio/analysis.ts';
import {localMutation} from '../src/server/http.ts';
import {checkSubject} from '../src/server/pixel/direct.ts';
import {inferGraphic} from '../src/shared/diagrams.ts';

const analysis:Analysis={width:1920,height:1080,hasAudio:true,transcript:'隐私语音原文',voiceNote:'仅本机',visualNote:'原画面',
  storyNote:'用户分析',keyframes:[0,5],method:'timeline',detected:profile};
function setup(){
  const p=new ProjectStore(':memory:');
  const studio=new StudioStore(p);
  studio.pixels.voices.create({id:'speaker',hash:'a'.repeat(64),name:'本地音色',durationSeconds:8,path:'voices/test.wav',referenceText:'隐私音色原文'});
  const source={kind:'movie' as const,id:randomUUID(),path:'pixel/hidden.mp4',extension:'mp4'};
  const r=studio.addReference(sample.id,sample.title,'test',source,analysis);
  const wire={...base,reference:{id:r.id,revision:r.revision,choices:allTraits}};
  return {p,studio,r,wire,source,brief:studio.brief(wire),pixels:studio.pixels};
}
test('server selects only reviewed reference fields and the director receives no paths, names or transcripts',async()=>{
  const {p,studio,r,wire,brief}=setup();
  try{
    const board=offlineBoard(brief);
    let calls=0;
    const fake=async(prompt:string)=>{
      calls++;
      assert.match(prompt,/误区对照/);assert.match(prompt,/科普图解/);assert.match(prompt,/12 镜/);
      assert.doesNotMatch(prompt,/隐私语音原文|隐私音色原文|私有参考片名|hidden\.mp4|621cd525/);
      return {value:board,usage:{promptTokens:12,completionTokens:13}};
    };
    const draft=studio.newDraft(brief,'model');
    assert.equal(draft.id,studio.newDraft(brief,'model').id);
    assert.equal(studio.claimDraft()!.id,draft.id);
    assert.throws(()=>studio.remove('draft',draft.id));
    const result=await directFilm(brief,'model',{deepseek:fake,deerflow:fake});
    assert.equal(calls,1);
    assert.equal(studio.finishDraft(draft.id,result.board,result.usage).usage!.completionTokens,13);
    assert.throws(()=>studio.brief({...wire,reference:brief.reference}));
    assert.throws(()=>studio.brief({...wire,reference:{...wire.reference,choices:{story:true,art:1,pace:false}}}));
    const choice=studio.brief({...wire,reference:{...wire.reference,choices:{story:false,art:false,pace:true}}});
    assert.equal(guidance(choice).length,1);
    assert.doesNotMatch(guidance(choice).join(''),/误区对照|科普图解/);
    const edited=studio.editReference(r.id,{revision:1,count:5,style:'ink',structure:'steps',title:'校正片名'});
    assert.equal(edited.profile!.starts.length,5);
    assert.throws(()=>studio.brief(wire),/更新/);
    assert.throws(()=>studio.editReference(r.id,{revision:1,count:0}),/更新/);
    assert.throws(()=>studio.editReference(r.id,{revision:2,count:-1}));
    const reset=studio.editReference(r.id,{revision:2,reset:true});
    assert.deepEqual(reset.profile,profile);
    assert.equal(reset.title,'校正片名');
    assert.equal(studio.draft(draft.id).brief.reference?.title,sample.title);
  }finally{p.close()}
});
test('review holds its own revision even after edits, ref removal, draft removal or an attempted duplicate',()=>{
  const {p,studio,r,brief,pixels,source}=setup();
  try{
    const board=offlineBoard(brief);
    const draft=studio.newDraft(brief,'model',board);
    studio.remove('reference',r.id);
    assert.equal(studio.library().references.length,0);
    assert.throws(()=>studio.addReference(randomUUID(),'重复','test',source,analysis),/回收站/);
    assert.throws(()=>studio.reference(r.id));
    const movie=studio.approve(draft.id,draft.revision);
    assert.equal(studio.approve(draft.id,draft.revision).id,movie.id);
    assert.equal(movie.brief.polish,undefined);
    assert.deepEqual(movie.brief.reference,draft.brief.reference);
    assert.throws(()=>studio.remove('movie',movie.id));
    const changed=studio.editDraft(draft.id,{revision:draft.revision,board:{...board,title:'新分镜'}});
    assert.equal(changed.revision,2);
    assert.throws(()=>studio.editDraft(draft.id,{revision:1,board}));
    assert.throws(()=>studio.approve(draft.id,1));
    studio.remove('draft',draft.id);
    assert.throws(()=>studio.approve(draft.id,changed.revision));
    assert.equal(pixels.claim()!.draftId,draft.id);
    assert.equal(pixels.lockedBoard(movie.id).title,board.title);
    pixels.finish(movie.id);
    studio.restore('reference',r.id);studio.restore('draft',draft.id);
    assert.equal(studio.addReference(randomUUID(),'同一个来源','test',source,analysis).id,r.id);
    assert.equal(studio.library().drafts[0].title,'新分镜');
    assert.equal(studio.library().removed.length,0);
    assert.throws(()=>studio.restore('reference',r.id));
  }finally{p.close()}
});
test('deleting one version never renumbers others and a remaster resumes from its own parent',()=>{
  const {p,pixels,studio,brief}=setup();
  try{
    const one=pixels.enqueue(brief,'m');
    pixels.claim();pixels.finish(one.id);
    const two=pixels.remaster(one.id);
    assert.throws(()=>studio.remove('movie',one.id),/重制/);
    pixels.claim();pixels.fail(two.id,'测试中断');
    assert.equal(studio.remove('movie',one.id).version,1);
    assert.throws(()=>pixels.detail(one.id));
    assert.throws(()=>pixels.remaster(one.id));
    pixels.resume(two.id);
    const task=pixels.claim()!;
    assert.equal(pixels.remasterParent(task).id,one.id);
    pixels.finish(two.id);
    assert.deepEqual(pixels.list().map(v=>v.version),[2]);
    const third=pixels.remaster(two.id);
    pixels.claim();pixels.finish(third.id);
    studio.remove('movie',two.id);
    assert.deepEqual(pixels.list().map(v=>v.version),[3]);
    studio.restore('movie',one.id);studio.restore('movie',two.id);
    assert.deepEqual(pixels.list().map(v=>v.version),[3,2,1]);
  }finally{p.close()}
});
test('course export removal leaves the course editable and restores the same download',()=>{
  const {p,studio}=setup();
  try{
    const original=p.create('保留课程');
    const job=p.enqueue(original.id,original.version);
    assert.throws(()=>studio.remove('export',job.id));
    p.claim();p.finish(job.id,'movie.mp4');
    assert.equal(studio.exported()[0].id,job.id);
    studio.remove('export',job.id);
    assert.equal(p.job(job.id),undefined);
    assert.deepEqual(p.jobs(original.id),[]);
    assert.deepEqual(p.get(original.id),original);
    studio.restore('export',job.id);
    assert.equal(p.job(job.id)?.output,'movie.mp4');
  }finally{p.close()}
});
test('unfinished scripts can be saved, never rendered, and cannot submit executable drawing data',()=>{
  const {p,studio}=setup();
  try{
    const brief={...base,prompt:'新的选题'};
    const b=offlineBoard(brief);
    const draft=studio.newDraft(brief,'',b);
    assert.throws(()=>studio.approve(draft.id,draft.revision),/讲稿/);
    assert.throws(()=>readBoard(b,brief.seconds));
    assert.throws(()=>readBoard({...b,shots:b.shots.map(s=>({...s,lines:['文本'],graphic:'file://graphic'}))},brief.seconds),/图解/);
    assert.equal(studio.pixels.list().length,0);
    assert.equal(studio.library().drafts.length,1);
  }finally{p.close()}
});
test('analysis is recoverable, interrupted paid writing is never silently retried',()=>{
  const {p,studio,brief}=setup();
  try{
    const r=studio.addReference(randomUUID(),'上传参考','file-key',{kind:'upload',path:'private/file.mp4',extension:'mp4'});
    const d=studio.newDraft(brief,'model');
    assert.equal(studio.claimReference()!.ref.id,r.id);
    assert.throws(()=>studio.remove('reference',r.id));
    studio.refProgress(r.id,.55,'进度');studio.claimDraft();studio.recoverInterrupted();
    assert.equal(studio.draft(d.id).status,'failed');
    assert.equal(studio.claimDraft(),undefined);
    assert.equal(studio.reference(r.id).status,'failed');
    studio.retryReference(r.id);studio.claimReference();studio.completeReference(r.id,analysis);
    assert.equal(studio.reference(r.id).status,'ready');
    assert.doesNotMatch(JSON.stringify(studio.library()),/private\/file\.mp4/);
  }finally{p.close()}
});
test('the four lesson examples cover all durations, structures and compressed or stretched pacing',()=>{
  for(const prompt of examples)for(const seconds of durations)for(const structure of Object.keys(storyNames) as Structure[]){
    for(const n of [0,5,9,18]){
      const pace=n?{seconds,starts:Array.from({length:n},(_,i)=>i*seconds/n)}:undefined;
      const brief=readBrief({...base,prompt,seconds,reference:{id:sample.id,title:sample.title,structure,pace}});
      const b=readBoard(offlineBoard(brief),seconds,pace);
      const film=previewFilm(b,brief);
      assert.equal(editingReason(b,seconds),null);
      checkSubject(brief,b.shots.flatMap(s=>s.lines));
      assert.equal(film.frames,seconds*30);assert.equal(film.shots.length,planFor(brief).count);
      assert.equal(film.captions.at(-1)!.endMs,seconds*1000);
    }
  }
});
test('an internal film yields the authoritative timeline and chosen style across all renderers',()=>{
  const {p,pixels,brief}=setup();
  try{
    const movie=pixels.enqueue(brief,'m');
    for(const style of Object.keys(artNames)){
      const b=readBrief({...brief,reference:{...brief.reference,style}});
      const film=previewFilm(offlineBoard(b),b);
      const a=fromMovie({...movie,status:'succeeded',brief:b,film});
      assert.equal(a.detected.style,style);
      assert.equal(a.method,'timeline');assert.equal(a.detected.starts.length,film.shots.length);
      assert.equal(inferGraphic(film.shots[0],film.title),'cache');
    }
  }finally{p.close()}
});
test('the local mutation boundary rejects cross-origin requests and oversize uploads',()=>{
  const url='http://127.0.0.1:3000/api/references';
  for(const origin of ['https://example.test','http://127.0.0.1:4198','null'])
    assert.throws(()=>localMutation(new Request(url,{headers:{origin}}),512));
  assert.throws(()=>localMutation(new Request(url,{headers:{'content-length':'513'}}),512));
});

import {priceEstimate} from '../src/shared/pricing.ts';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workStudio} from '../src/server/studio/work.ts';
import {importUpload,streamMedia} from '../src/server/studio/media.ts';
import {getStore} from '../src/server/db/index.ts';
import {POST as changeStudio,GET as readStudio} from '../src/app/api/studio/route.ts';

test('estimates distinguish non-billable previews, optional shortening and a normal write',()=>{
  const first=priceEstimate('deepseek-flash',base)!;
  const both=priceEstimate('deepseek-flash',base,true,true)!;
  assert.ok(first.min>0&&first.max===2*first.min);
  assert.equal(both.min,first.min);
  assert.ok(both.max>first.max);
  assert.equal(priceEstimate('deepseek-flash',base,false,true)!.min,0);
  assert.equal(priceEstimate('unknown',base),undefined);
  assert.equal(priceEstimate('deepseek-flash',base,false,false),undefined);
});

test('upload endpoint sanitizes file names, deduplicates byte streams and supports ranged playback',async()=>{
  const root=mkdtempSync(join(tmpdir(),'studio-file-'));
  const prior=process.env.DATA_DIR;
  process.env.DATA_DIR=root;
  const {p,studio}=setup();
  try{
    const url='http://127.0.0.1:3000/api/references';
    const file=(name:string,bytes='0123456789',origin='http://127.0.0.1:3000')=>new Request(url,{method:'POST',headers:{
      'X-Video-Name':encodeURIComponent(name),origin,'Content-Type':'video/mp4'},body:bytes});
    await assert.rejects(importUpload(studio,file('file.m3u8')));
    await assert.rejects(importUpload(studio,file('foo.mp4','','http://not-local.test')));
    await assert.rejects(importUpload(studio,file('file.mp4','')));
    const r=await importUpload(studio,file('../测试演示.mp4'));
    assert.equal(r.title,'测试演示');
    assert.equal((await importUpload(studio,file('other.mp4'))).id,r.id);
    const path=studio.source(r.id).path;
    assert.equal(path,'references/'+r.id+'/source.mp4');
    const read=(range:string)=>streamMedia(new Request(url,{headers:{range}}),path,'video/mp4');
    const response=read('bytes=2-6');
    assert.equal(response.status,206);
    assert.equal(response.headers.get('content-range'),'bytes 2-6/10');
    assert.equal(await response.text(),'23456');
    assert.equal(await read('bytes=-2').text(),'89');
    assert.equal(read('bytes=200-').status,416);
    assert.throws(()=>readBoard({shots:[]},30));
  }finally{p.close();if(prior===undefined)delete process.env.DATA_DIR;else process.env.DATA_DIR=prior}
});

test('studio HTTP write, background director, and manual review complete with a local provider fixture only',async t=>{
  const root=mkdtempSync(join(tmpdir(),'studio-review-'));
  const before={...process.env};
  Object.assign(process.env,{DATA_DIR:root,DEEPSEEK_MODEL:'deepseek-flash',DEEPSEEK_API_KEY:'local-fixture-only',DEEPSEEK_API_ENDPOINT:'http://127.0.0.1:19492/chat/completions'});
  const projects=getStore();
  const studio=new StudioStore(projects);
  const post=(data:unknown)=>changeStudio(new Request('http://127.0.0.1:3000/api/studio',{method:'POST',
    headers:{origin:'http://127.0.0.1:3000','content-type':'application/json'},body:JSON.stringify(data)}));
  try{
    const r=studio.addReference(randomUUID(),'私人课件名称','source',{id:randomUUID(),kind:'movie',version:5,path:'private/video.mp4',extension:'mp4'},analysis);
    const wire={...base,reference:{id:r.id,revision:r.revision,choices:{art:false,pace:true,story:true}},visual:'ink'};
    const brief=studio.brief(wire);
    assert.equal(brief.reference?.sourceVersion,5);assert.equal(brief.reference?.style,undefined);
    const fake=offlineBoard(brief);
    const http=t.mock.method(globalThis,'fetch',async(url:unknown,init?:RequestInit)=>{
      assert.equal(String(url),'http://127.0.0.1:19492/chat/completions');
      const sent=String(init?.body);
      assert.doesNotMatch(sent,/私人课件|隐私语音原文|private\/video|科普图解/);
      assert.match(sent,/黑白手绘/);assert.match(sent,/误区对照/);
      return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(fake)}}],usage:{prompt_tokens:987,completion_tokens:1345}});
    });
    const result=await post({action:'write',brief:wire});
    assert.equal(result.status,202);
    const {id}=await result.json();
    assert.equal(studio.draft(id).status,'queued');
    assert.equal(await workStudio(studio),true);
    assert.equal(await workStudio(studio),false);
    assert.equal(http.mock.callCount(),1);
    const draft=studio.draft(id);
    assert.equal(draft.status,'ready',draft.message);
    assert.equal(draft.usage?.completionTokens,1345);
    assert.equal(studio.pixels.list().length,0);
    assert.equal(JSON.parse(readFileSync(join(root,'drafts',id,'reply.json'),'utf8')).model,'deepseek-flash');
    const modified={...draft.board,title:'修改后再确认'};
    const edit={action:'editDraft',id,changes:{revision:draft.revision,board:modified}};
    assert.equal((await post(edit)).status,200);
    assert.equal((await post(edit)).status,409);
    assert.equal((await (await readStudio()).json()).drafts[0].title,'修改后再确认');
    assert.equal(http.mock.callCount(),1);
    assert.equal((await post({action:'remove',kind:'draft',id})).status,200);
    assert.equal((await (await readStudio()).json()).drafts.length,0);
    assert.equal((await post({action:'restore',kind:'draft',id})).status,200);
    assert.equal((await post({action:'write',brief:{...wire,reference:brief.reference}})).status,400);
  }finally{
    projects.close();
    delete (globalThis as typeof globalThis & {lessonStore?:ProjectStore}).lessonStore;
    for(const k of ['DATA_DIR','DEEPSEEK_MODEL','DEEPSEEK_API_KEY','DEEPSEEK_API_ENDPOINT']){
      if(before[k]===undefined)delete process.env[k];else process.env[k]=before[k];
    }
  }
});
