import { test } from 'node:test';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {syncBuiltinESMExports} from 'node:module';
import {defaultSpeech,legacySpeech,readSpeech} from '../src/shared/local-speech.ts';
import {passages,passageLayout,subtitleParts,fitSpeed} from '../src/server/pixel/passages.ts';
import assert from 'node:assert/strict';
import { ProjectStore } from '../src/server/db/store.ts';
import { VoiceStore } from '../src/server/voices/store.ts';

const feature = () => import('../src/shared/pixel.ts');
const queue = () => import('../src/server/pixel/store.ts');
const timing = () => import('../src/server/pixel/timing.ts');
const provider = () => import('../src/server/pixel/direct.ts');
const settings = { prompt: '为什么树叶会变黄？', seconds: 45 as const, engine:'deerflow' as const, voiceId: 'voice-1' };
const shots = ['hook','chat','inspect','store','route','compare','search','wrap'].map((scene,i) => ({
  scene, camera: i%2 ? 'push':'wide', mood:'curious', action:'inspect', prop:'leaf', place:'garden',
  title:'树叶的秘密', left:'翠绿', right:'金黄', lines:['昨天看起来还是绿色。','怎么过了一晚就变黄了？']
}));
const raw = { title:'树叶的四季', summary:'叶绿素减少，其他颜色显露出来。', shots };
const story = async () => (await feature()).readBoard(raw,45);

test('a sentence can launch a movie without a saved course; untrusted endpoints and invalid budgets are rejected', async()=>{
  const {readBrief} = await feature();
  assert.deepEqual(readBrief({prompt:'  为什么树叶会变黄？ '}),{prompt:settings.prompt,seconds:75,engine:'deerflow'});
  for(const bad of [{prompt:'  '},{prompt:'X'.repeat(501)},{seconds:20},{engine:'random-url'},{url:'https://wrong.example/'},{voiceId:'../private'}])
    assert.throws(()=>readBrief({...settings,...bad}));
});
test('director accepts different subjects without special cases, refuses arbitrary rendering instructions',async()=>{
  const {readBoard}=await feature();
  const a=await story();
  assert.equal(a.title,'树叶的四季'); assert.equal(a.shots[2].prop,'leaf');
  const b=readBoard({...raw,title:'轮船为什么能浮起来',shots:shots.map(s=>({...s,prop:'boat',left:'重力',right:'浮力'}))},45);
  assert.equal(b.shots[2].prop,'boat');assert.equal(b.shots[2].right,'浮力');
  for(const bad of [{scene:'../../x'},{lines:['一句','二句','三句']},{lines:['','n']},{title:'x'.repeat(40)},{action:'exec'},{script:'alert(1)'},{prop:'external.svg'}])
    assert.throws(()=>readBoard({...raw,shots:shots.map((s,i)=>i===1?{...s,...bad}:s)},45));
  assert.throws(()=>readBoard({...raw,shots:shots.slice(0,2)},45));
});
test('the timeline places every utterance and action inside its shot and exactly meets the requested duration',async()=>{
  const {layout,asSrt}=await timing();
  const plan=await story();
  const durations=Array.from({length:16},(_,i)=>i%2?2.46:2.02);
  const movie=layout(plan,durations,45);
  assert.equal(movie.frames,1350);assert.equal(movie.shots.length,8);
  assert.equal(movie.captions.length,16);assert.equal(movie.shots[0].from,0);
  let frame=0;
  for (const s of movie.shots) {
    assert.equal(s.from,frame); frame+=s.frames;
    assert.ok(s.first<s.second && s.second<s.frames);
  }
  assert.equal(frame,1350);
  for (const [i,c] of movie.captions.entries()){
    assert.ok(c.startMs<c.endMs && c.endMs<=45000);
    if(i)assert.ok(c.startMs>=movie.captions[i-1].endMs);
    assert.ok(c.endMs-c.startMs>=Math.floor(durations[i]*1000)-1);
  }
  assert.match(asSrt(movie.captions),/00:00:0\d,\d{3} --> 00:00:0\d,\d{3}\n昨天看起来还是绿色/);
  assert.throws(()=>layout(plan,durations.slice(1),45));
  assert.throws(()=>layout(plan,durations.map(()=>12),45));
});
test('one active task per brief, exact voice binding, durable progress, no alteration of normal courses',async()=>{
  const {PixelStore}=await queue();
  const db=new ProjectStore(':memory:');
  try {
    const voices=new VoiceStore(db);
    voices.create({id:'voice-1',hash:'f'.repeat(64),durationSeconds:7,path:'voices/local.wav',name:'旁白',referenceText:'测试原文不可外发'});
    const store=new PixelStore(db); const old=db.create('保留课程');
    const a=store.enqueue(settings,'deepseek-flash');
    const b=store.enqueue(settings,'deepseek-flash');
    assert.equal(a.id,b.id);assert.equal(store.list().length,1);
    assert.doesNotMatch(JSON.stringify(store.detail(a.id)),/不可外发|local\.wav|f{64}/);
    assert.equal(store.claim()?.id,a.id);assert.equal(store.claim(),undefined);
    store.progress(a.id,'voice',.21,'已完成导演稿');
    store.progress(a.id,'voice',.18,'不能倒退');
    assert.equal(new PixelStore(db).detail(a.id).progress,.21);
    assert.throws(()=>store.resume(a.id));
    store.recoverInterrupted();assert.equal(store.detail(a.id).status,'failed');
    store.resume(a.id);assert.equal(store.claim()?.id,a.id);store.finish(a.id);
    assert.equal(store.detail(a.id).status,'succeeded');
    assert.throws(()=>store.resume(a.id));
    assert.notEqual(store.enqueue(settings,'deepseek-flash').id,a.id);
    voices.archive('voice-1');assert.throws(()=>store.enqueue({...settings,prompt:'另一课'},'deepseek-flash'));
    assert.deepEqual(db.list(),[old]);
  } finally {db.close()}
});
test('delivery supports seeking and does not allow arbitrary files, malformed ranges or unfinished exports',async()=>{
  const {assetType,byteRange}=await import('../src/server/pixel/files.ts');
  assert.equal(assetType('film.mp4','succeeded'),'video/mp4');
  assert.throws(()=>assetType('film.mp4','running'));
  for(const n of ['../db','../film.mp4','constructor','voice.wav','__proto__'])assert.throws(()=>assetType(n,'succeeded'));
  assert.deepEqual(byteRange('bytes=0-3',10),[0,3]);
  assert.deepEqual(byteRange('bytes=6-',10),[6,9]);
  assert.deepEqual(byteRange('bytes=-2',10),[8,9]);
  assert.deepEqual(byteRange('bytes=5-100',10),[5,9]);
  for(const bad of ['bytes=11-','bytes=9-2','bytes=1-2,3-4','bytes=-0'])assert.throws(()=>byteRange(bad,10));
});
test('director transmits only the idea and brief, validates the reply and never silently switches or retries',async()=>{
  const {directFilm}=await provider();
  const calls:string[]=[];
  const remote=async(s:string)=>{calls.push(s);return {value:raw,usage:{promptTokens:20,completionTokens:120}}};
  const r=await directFilm(settings,'deepseek-flash',{deerflow:remote,deepseek:async()=>{throw new Error('unauthorized fallback')}});
  assert.equal(r.board.title,'树叶的四季');assert.equal(calls.length,1);
  assert.match(calls[0],/为什么树叶会变黄/);assert.doesNotMatch(calls[0],/voice-1|app\.sqlite/);
  let n=0;
  await assert.rejects(()=>directFilm(settings,'deepseek-flash',{deerflow:async()=>{n++;throw Error('offline')},deepseek:remote}));
  assert.equal(n,1);assert.equal(calls.length,1);
});

test('a locked script becomes a stereo mix with exact duration, audible narration, bounded gain and silence checks',async()=>{
  const {mix,chooseSpeed,spokenText}=await import('../src/server/pixel/sound.ts');
  const {layout}=await timing(); const board=await story();
  assert.equal(chooseSpeed(61,75),1);
  assert.ok(chooseSpeed(72,75)>1);
  assert.ok(chooseSpeed(50,75)<1);
  assert.equal(spokenText('AI Agent，也叫智能体。').includes('Agent'),false);
  const film=layout(board,Array(16).fill(2.24),45);
  const tone=Buffer.alloc(107520);
  for(let j=0;j<tone.length/2;j++)tone.writeInt16LE(Math.round(7800*Math.sin(j*.29)),2*j);
  const lines=Array(16).fill(tone);
  assert.throws(()=>mix(film,lines.slice(1)));
  assert.throws(()=>mix(film,[Buffer.alloc(tone.length),...lines.slice(1)]));
  const pcm=mix(film,lines);
  assert.equal(pcm.length,45*24000*4);
  let peak=0,side=0,energy=0;
  for(let j=0;j<pcm.length;j+=4){
    const l=pcm.readInt16LE(j),r=pcm.readInt16LE(j+2);
    peak=Math.max(peak,Math.abs(l),Math.abs(r));side+=Math.abs(l-r); energy+=l*l;
  }
  assert.ok(peak<32000 && peak>4500);
  assert.ok(side>10000);
  assert.ok(Math.sqrt(energy/(pcm.length/4))>1600);
});
test('invalid, black or truncated video and missing audio cannot be marked ready',async()=>{
  const {verify}=await import('../src/server/pixel/verify.ts');
  const v={codec_type:'video',codec_name:'h264',width:1920,height:1080,duration:'45',nb_frames:'1350',avg_frame_rate:'30/1'};
  const a={codec_type:'audio',codec_name:'aac',sample_rate:'48000',channels:2,duration:'45.01'};
  const luma=Buffer.alloc(1350*16*9,110);
  const film=(await timing()).layout(await story(),Array(16).fill(2.24),45);
  const report=verify([v,a],luma,film,1250000,1);
  assert.equal(report.voiceCount,16);assert.equal(report.frames,1350);
  for(const input of [[v],[v,{...a,duration:'39'}],[{...v,nb_frames:'1349'},a],[{...v,width:960},a]])
    assert.throws(()=>verify(input,luma,film,1250000,1));
  luma.fill(0,0,16*9);
  assert.throws(()=>verify([v,a],luma,film,1250000,1));
});
test('production reuses accepted storyboards and validated voice lines after an interruption',async()=>{
  const {cachedBoard,voiceKey}=await import('../src/server/pixel/produce.ts');
  const board=await story();const prompt={...settings,seconds:45 as const};
  const job={brief:prompt,model:'deepseek-flash'};
  const accepted={board,engine:settings.engine,model:job.model,brief:prompt,usage:null};
  assert.deepEqual(cachedBoard(accepted,job)?.board,board);
  assert.throws(()=>cachedBoard({...accepted,brief:{...prompt,prompt:'不同的主题'}},job));
  assert.throws(()=>cachedBoard({...accepted,board:{...board,shots:[]}},job));
  assert.notEqual(voiceKey('hash','想法'),voiceKey('hash','动手'));
  assert.notEqual(voiceKey('hash','想法'),voiceKey('other','想法'));
});

test('HTTP queues a one-sentence movie, enforces local mutation, and supports opening and resuming the same job',async t=>{
  const home=await import('../src/app/api/pixel/route.ts');
  const detail=await import('../src/app/api/pixel/[id]/route.ts');
  const assets=await import('../src/app/api/pixel/[id]/[asset]/route.ts');
  const db=new ProjectStore(':memory:');
  const holder=globalThis as typeof globalThis & {lessonStore?:ProjectStore};
  const previous=holder.lessonStore,prevKey=process.env.DEEPSEEK_API_KEY;
  const oldHome=process.env.COSYVOICE_HOME;
  const runtime=resolve('test-only-missing-cosy-runtime');
  process.env.COSYVOICE_HOME=runtime;
  try{
    holder.lessonStore=db;
    process.env.DEEPSEEK_API_KEY='test-not-a-model-key';
    new VoiceStore(db).create({id:'v1',name:'本地测试',hash:'a'.repeat(64),durationSeconds:6,referenceText:'私人引用',path:'voices/private.wav'});
    const request=(body:unknown,origin='http://127.0.0.1:3000')=>new Request('http://127.0.0.1:3000/api/pixel',{
      method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify(body)});
    const req=new Request('http://127.0.0.1:3000/api/pixel');
    assert.equal((await home.POST(request({prompt:'测试'},'https://example.org'))).status,400);
    assert.equal((await home.POST(request({prompt:'x'.repeat(6000)}))).status,400);
    const missing=await home.POST(request({prompt:'如何看懂一张地图'}));
    assert.equal(missing.status,400);
    assert.match((await missing.json()).error,/CosyVoice 3/);
    const exists=fs.existsSync;
    t.mock.method(fs,'existsSync',(path:fs.PathLike)=>String(path).startsWith(runtime)||exists(path));
    syncBuiltinESMExports();
    const response=await home.POST(request({prompt:'如何看懂一张地图'}));
    assert.equal(response.status,202);
    const job=await response.json();
    assert.deepEqual(job.brief.speech,defaultSpeech);
    assert.equal(job.brief.seconds,75);assert.equal(job.brief.engine,'deerflow');
    const context={params:Promise.resolve({id:job.id})};
    const r=await detail.GET(req,context);
    assert.equal((await r.json()).status,'queued');
    assert.equal((await detail.POST(request({}),context)).status,409);
    assert.equal((await assets.GET(req,{params:Promise.resolve({id:job.id,asset:'film.mp4'})})).status,404);
    const store=new (await queue()).PixelStore(db);
    store.claim();store.fail(job.id,'已中断');
    assert.equal((await detail.POST(request({}),context)).status,202);
    const state=JSON.stringify(await (await home.GET()).json());
    assert.doesNotMatch(state,/私人引用|private.wav|test-not-a-model-key|a{64}/);
  }finally{
    t.mock.restoreAll();syncBuiltinESMExports();
    if(oldHome===undefined)delete process.env.COSYVOICE_HOME;else process.env.COSYVOICE_HOME=oldHome;
    holder.lessonStore=previous;
    if(prevKey===undefined)delete process.env.DEEPSEEK_API_KEY;else process.env.DEEPSEEK_API_KEY=prevKey;
    db.close();
  }
});

test('an accurate headline cannot hide a story that never teaches the requested subject',async()=>{
  const {directFilm}=await provider();
  const ask={...settings,prompt:'为什么 DNS 需要缓存？',seconds:45 as const};
  const unrelated={...raw,title:ask.prompt,summary:'缓存减少重复查询。'};
  const answer=(value:unknown)=>async()=>({value,usage:null});
  await assert.rejects(()=>directFilm(ask,'model',{deerflow:answer(unrelated),deepseek:answer(raw)}),/旁白|选题/);
  const valid={...unrelated,shots:shots.map((s,i)=>i!==1?s:{...s,lines:['DNS 会暂存查到的地址。','下次命中缓存，就能少查一次。']})};
  const {board}=await directFilm(ask,'model',{deerflow:answer(valid),deepseek:answer(raw)});
  assert.equal(board.title,ask.prompt);
  const chinese={...ask,prompt:'为什么轮船能浮起来？'};
  await assert.rejects(()=>directFilm(chinese,'model',{deerflow:answer(raw),deepseek:answer(raw)}),/旁白|选题/);
});

test('long mixed narration is measured by display width and excessive output is still blocked',async()=>{
  const {readBoard}=await feature();
  const mixed='A local voice 可以在电脑上生成清晰的普通话。';
  const withLine=(line:string)=>({...raw,shots:shots.map((s,i)=>i===2?{...s,lines:[line,'先检查本地音色。']}:s)});
  assert.equal(readBoard(withLine(mixed),45).shots[2].lines[0],mixed);
  assert.throws(()=>readBoard(withLine('大'.repeat(54)),45));
});
test('a paid reply is captured before validation and rechecking it makes no new requests',async()=>{
  const {directFilm,replayReply}=await provider();
  const brief={...settings,seconds:45 as const};let count=0;
  let receipt:unknown;
  const providerFn=async()=>{count++;return {value:{...raw,shots:[]},usage:{promptTokens:145,completionTokens:75}}};
  await assert.rejects(()=>directFilm(brief,'model',{deerflow:providerFn,deepseek:providerFn},(r:unknown)=>{receipt=r}));
  assert.ok(receipt);
  assert.throws(()=>replayReply(brief,'model',receipt),/分镜数量/);
  const saved={...receipt,value:raw};
  assert.equal(replayReply(brief,'model',saved).usage?.completionTokens,75);
  assert.throws(()=>replayReply({...brief,prompt:'完全不同的内容'},'model',saved));
  assert.throws(()=>replayReply(brief,'other-model',saved));
  assert.equal(count,1);
});

test('the pacing editor is opt-in, requests a single compact script and preserves camera and timing intent',async()=>{
  const {editingReason,condense,applyEdit}=await import('../src/server/pixel/edit.ts');
  const source=await story();
  const tooLong={...source,shots:source.shots.map(s=>({...s,lines:s.lines.map(l=>l+l) as [string,string]}))};
  assert.equal(editingReason(source,45),null);
  assert.match(editingReason(tooLong,45)!,/长/);
  assert.match(editingReason({...source,shots:source.shots.map(s=>({...s,lines:['还有一起真实事故。',s.lines[1]!]}))},45)!,/来源/);
  let calls=0,receipt:unknown;
  const value={summary:source.summary,cuts:source.shots.map(s=>[s.title,s.left,s.right,...s.lines])};
  const handler=async(p:string)=>{assert.doesNotMatch(p,/voice-1|private.wav/);calls++;return {value,usage:{promptTokens:8,completionTokens:24}}};
  const cfg={...settings,seconds:45 as const};
  await assert.rejects(()=>condense(tooLong,cfg,'model',()=>{},handler));
  assert.equal(calls,0);
  const allowed={...cfg,polish:true};
  const result=await condense(tooLong,allowed,'model',(r:unknown)=>{receipt=r},handler);
  assert.equal(calls,1);assert.deepEqual(result.board,source);
  assert.deepEqual(applyEdit(tooLong,allowed,'model',receipt),result);
  assert.throws(()=>applyEdit(source,allowed,'model',receipt));
  assert.throws(()=>applyEdit(tooLong,allowed,'different',receipt));
  assert.equal(calls,1);
});

test('recover the named subject of an edit only from an explicit matching source and cue',async()=>{
  const {resolveSubject}=await import('../src/server/pixel/edit.ts');
  const source=await story();
  source.shots[1].lines=['DNS 可以缓存域名查询结果。','下次不用从头查。'];
  const shortened=structuredClone(source);
  shortened.shots[1].left='DNS';
  shortened.shots[1].lines[0]='关键是它能保存查询结果，';
  const fixed=resolveSubject('DNS 为什么要缓存？',shortened,source);
  assert.equal(fixed.shots[1].lines[0],'关键是 DNS 能保存查询结果，');
  assert.equal(shortened.shots[1].lines[0],'关键是它能保存查询结果，');
  assert.deepEqual(resolveSubject('DNS 为什么要缓存？',shortened,await story()),shortened);
  assert.deepEqual(resolveSubject('TCP 为什么有序？',shortened,source),shortened);
});

test('two takes of one brief can be revisited without mixing voices, subjects or durations',async()=>{
  const {groupTakes}=await feature();
  const same={...settings,seconds:45 as const};
  const group=groupTakes([
    {id:'v2',brief:{...same,polish:true}},
    {id:'other',brief:{...same,prompt:'另一个问题'}},
    {id:'v1',brief:same},
    {id:'long',brief:{...same,seconds:75 as const}},
    {id:'voice',brief:{...same,voiceId:'v2'}}
  ]);
  assert.deepEqual(group.map(g=>g.map(x=>x.id)),[['v2','v1'],['other'],['long'],['voice']]);
});

test('local speech review detects a repeated word, listens to one alternative and keeps the clearer take',async()=>{
  const {review,difference}=await import('../src/server/pixel/listen.ts');
  const expected='请读出正确的图书编号。';
  const repeat='请读出正正确的图书编号。';
  assert.ok(difference(expected,repeat).retry);
  assert.ok(difference(expected,'正确的图书编号').retry);
  assert.ok(!difference(expected,'请读出正确的图书编好').retry);
  let recorded=0;
  const first=Buffer.from('A'),second=Buffer.from('B');
  const result=await review(expected,first,async b=>b===first?repeat:expected,async()=>{recorded++;return second});
  assert.equal(result.audio,second);assert.equal(recorded,1);assert.equal(result.needsReview,false);
  const worse=await review(expected,first,async b=>b===first?repeat:'无关内容',async()=>second);
  assert.equal(worse.audio,first);assert.equal(worse.needsReview,true);
  const offline=await review(expected,first,async()=>{throw Error('offline')},async()=>{recorded++;return second});
  assert.equal(offline.checked,false);assert.equal(offline.audio,first);assert.equal(recorded,1);
});

test('missing headings, duplicate shots and early endings are repaired without changing the narration',async()=>{
  const {replayReply}=await provider();
  const brief={...settings,seconds:45 as const};
  const broken={...raw,shots:raw.shots.map(({title,...s},i)=>({...s,
    scene:['chat','chat','compare','compare','search','search','wrap','discover'][i]}))};
  const response={brief,model:'model',value:broken,usage:{promptTokens:10,completionTokens:42}};
  const {board}=replayReply(brief,'model',response);
  assert.deepEqual(board.shots.flatMap(s=>s.lines),broken.shots.flatMap(s=>s.lines));
  assert.ok(board.shots.every(s=>s.title.length>0));
  assert.equal(board.shots[0].scene,'hook');
  assert.equal(board.shots.at(-1)?.scene,'wrap');
  assert.ok(board.shots.slice(1,-1).every((s,i)=>s.scene!==board.shots[i].scene&&s.scene!=='wrap'));
  assert.equal(response.value.shots[0].scene,'chat');
  const unsafe=structuredClone(response);
  unsafe.value.shots[1].scene='../../x';
  assert.throws(()=>replayReply(brief,'model',unsafe));
});

test('turning off extra editing on resume also revokes an earlier opt-in',async()=>{
  const db=new ProjectStore(':memory:');
  const store=new (await queue()).PixelStore(db);
  try{
    store.voices.create({id:'voice-1',name:'旁白',referenceText:'用于验证恢复开关',path:'voices/example.wav',hash:'c'.repeat(64),durationSeconds:6});
    const movie=store.enqueue({...settings,polish:true},'mock');
    assert.equal(store.claim()?.brief.polish,true);
    store.fail(movie.id,'too long');
    store.resume(movie.id,false);
    assert.equal(!!store.claim()?.brief.polish,false);
    store.fail(movie.id,'too long');
    store.resume(movie.id,true);
    assert.equal(store.claim()?.brief.polish,true);
  }finally{db.close()}
});

test('all four duration options have an exact last frame and no subtitles beyond the cut',async()=>{
  const {durations,readBoard,FPS,shotCount}=await feature();
  const {layout}=await timing();
  for(const seconds of durations){
    const count=shotCount(seconds);
    const expanded=Array.from({length:count},(_,i)=>i===0?shots[0]:i===count-1?shots.at(-1)!:shots[1+(i-1)%6]);
    const board=readBoard({...raw,shots:expanded},seconds);
    const film=layout(board,Array(2*count).fill(.82*seconds/(count*2)),seconds);
    const last=film.shots.at(-1)!;
    assert.equal(last.from+last.frames,seconds*FPS);
    assert.ok(film.captions.at(-1)!.endMs<=seconds*1000);
  }
});

test('a local remaster pins a completed take, excludes model editing and deduplicates repeat clicks',async()=>{
  const db=new ProjectStore(':memory:');
  const store=new (await queue()).PixelStore(db);
  try{
    store.voices.create({id:'voice-1',name:'旁白',referenceText:'复用测试参考音频',path:'voices/example.wav',hash:'b'.repeat(64),durationSeconds:6});
    const movie=store.enqueue({...settings,polish:true},'mock');
    assert.throws(()=>store.remaster(movie.id));
    store.claim();store.finish(movie.id);
    const next=store.remaster(movie.id);
    assert.notEqual(next.id,movie.id);
    assert.equal(next.sourceId,movie.id);assert.ok(!next.brief.polish);
    assert.equal(next.id,store.remaster(movie.id).id);
    const zip=store.remaster(movie.id,legacySpeech);
    assert.deepEqual(zip.brief.speech,legacySpeech);
    assert.notEqual(zip.id,next.id);
    assert.deepEqual(store.detail(movie.id).brief.speech,defaultSpeech);
    assert.equal(zip.brief.voiceId,next.brief.voiceId);
    assert.equal(zip.sourceId,movie.id);
    store.claim();store.fail(next.id,'interrupted');
    assert.ok(!store.resume(next.id,true).brief.polish);
    assert.equal(store.detail(movie.id).status,'succeeded');
  }finally{db.close()}
});
test('review catches a missing ordinal or an inserted syllable even with a second homophone',async()=>{
  const {difference}=await import('../src/server/pixel/listen.ts');
  assert.equal(difference('我在第三站换车。','我在三站换车').retry,true);
  assert.equal(difference('回到那个已经说过的故事。','回到那那个已经说过的故事。').retry,true);
  assert.equal(difference('回到开头那个问题。','回到开头呢个的问题。').retry,true);
});

// The story cut uses a single, timed speech event per shot.
const diner={...settings,seconds:20 as const,story:'noodle' as const,prompt:'为什么 AI Agent 需要记忆，小狗点面不要香菜'};
const tableRead={
  garnish:'香菜',soup:'牛肉面',
  shots:[
    {beat:'order',line:'来碗牛肉面，别放香菜！',camera:'wide',move:'point'},
    {beat:'save',line:'不加香菜，记住啦！',camera:'push',move:'write'},
    {beat:'return',line:'老板，老样子！',camera:'follow',move:'wave'},
    {beat:'stop',line:'等等，这碗不放香菜！',camera:'close',move:'brake'},
    {beat:'serve',line:'嘿，你还记得呀！',camera:'wide',move:'carry'},
    {beat:'taste',line:'记忆，让智能体听懂了老样子。',camera:'push',move:'slurp'},
  ]
};

test('20s restaurant stories lock the cast, allow selected gestures, and never use generic room filler',async()=>{
  const {readBrief,readBoard,sameSource}=await feature();
  assert.deepEqual(readBrief(diner),diner);
  assert.throws(()=>readBrief({...diner,seconds:75}));
  assert.throws(()=>readBrief({...diner,story:'file://x'}));
  assert.throws(()=>readBrief({...diner,polish:true}));
  assert.equal(sameSource(diner,{...diner,prompt:'不要葱花'}),false);
  const {directFilm,replayReply}=await provider();
  let calls=0,reply:unknown;
  const engine=async(text:string)=>{
    calls++;
    assert.ok(text.includes('香菜')&&text.includes('stop')&&!text.includes('voice-1'));
    return {value:tableRead,usage:{promptTokens:10,completionTokens:12}};
  };
  const r=await directFilm(diner,'director',{deerflow:engine,deepseek:async()=>{throw Error()}},saved=>{reply=saved});
  const {board}=r;
  assert.deepEqual(board.shots.map(s=>s.stage?.beat),['order','save','return','stop','serve','taste']);
  assert.deepEqual(board.shots.map(s=>s.stage?.set),['rain','rain','sun','kitchen','sun','sun']);
  assert.equal(board.shots[3].stage?.move,'brake');
  assert.equal(board.shots[4].lines.length,1);
  assert.deepEqual(readBoard(JSON.parse(JSON.stringify(board)),20),board);
  assert.deepEqual(replayReply(diner,'director',reply),r);
  assert.equal(calls,1);
  const altered=structuredClone(board);
  altered.shots[3].stage!.set='rain';
  assert.throws(()=>readBoard(altered,20));
  for(const value of [{...tableRead,garnish:'葱花'},
      {...tableRead,shots:tableRead.shots.slice(0,4)},
      {...tableRead,shots:tableRead.shots.map((s,i)=>i===1?{...s,move:'../../private'}:s)},
      {...tableRead,shots:tableRead.shots.map((s,i)=>i===3?{...s,line:'给他加香菜！'}:s)}]){
    assert.throws(()=>replayReply(diner,'director',{brief:diner,model:'director',value}));
  }
});

test('story recuts fit real line lengths and preserve timing for the mid-air interception',async()=>{
  const {replayReply}=await provider();
  const {board}=replayReply(diner,'director',{brief:diner,model:'director',value:tableRead});
  const {layout}=await timing();
  const lengths=[2.03,1.62,1.32,2.1,1.91,2.9];
  const film=layout(board,lengths,20);
  assert.equal(film.frames,600);
  assert.equal(film.captions.length,6);
  assert.equal(film.shots.reduce((n,s)=>n+s.frames,0),600);
  film.shots.forEach((s,i)=>{
    const cue=film.captions[i];
    assert.equal(Math.round(cue.startMs*.03),s.from+s.first);
    assert.ok(s.first+Math.ceil(lengths[i]*30)<s.frames&&s.hit<s.reveal&&s.reveal<s.frames);
    assert.equal(s.from,i===0?0:film.shots[i-1].from+film.shots[i-1].frames);
  });
  assert.ok(film.shots[3].first>=15);
  assert.throws(()=>layout(board,[5,5,5,5,5,5],20));
  assert.throws(()=>layout(board,lengths.slice(1),20));
  const {mix}=await import('../src/server/pixel/sound.ts');
  const lines=lengths.map(d=>{
    const pcm=Buffer.alloc(Math.floor(24000*d)*2);
    for(let i=0;i<pcm.length;i+=2)pcm.writeInt16LE(Math.floor(4100*Math.sin(i*.06)),i);
    return pcm;
  });
  const output=mix(film,lines);
  assert.equal(output.length,20*24000*4);
  assert.deepEqual(output,mix(film,lines));
});

test('interception: garnish changes hands at contact, never enters the bowl, and the bowl stays put after service',async()=>{
  const {handOff,service,grip}=await import('../src/video/pixel/noodle/motion.ts');
  for(const move of ['brake','dash'] as const){
    const before=handOff(.39999,move),after=handOff(.40001,move);
    assert.ok(Math.hypot(before.leaf.x-after.leaf.x,before.leaf.y-after.leaf.y)<.1);
    assert.deepEqual(handOff(.40,move).leaf,handOff(.40,move).palm);
    for(let f=0;f<=120;f++){
      const c=handOff(f/120,move);
      assert.ok(c.leaf.y<=132);
      if(f/120>=.4)assert.deepEqual(c.palm,c.leaf);
      if(f/120<.28)assert.deepEqual(c.pinch,c.leaf);
    }
  }
  for(const move of ['carry','slide'] as const){
    const dinner=service(.8,move);
    assert.deepEqual(dinner.bowl,service(1,move).bowl);
    assert.ok(dinner.bowl.x<190&&dinner.bowl.y===196);
    assert.ok(service(.03,move).bowl.x>service(.33,move).bowl.x);
  }
  for(const u of [0,.1,.23,.33,.47,.67,.82,1]){
    const p=grip(u,'slurp');
    assert.ok(p.tips.x<=p.paw.x&&Math.abs(p.paw.x-p.tips.x)<80);
  }
});

test('theatre keeps substitutions, visible contact frames and local voices coherent',async()=>{
  const {directNoodles,readNoodles,storyFrame}=await import('../src/shared/noodle.ts');
  const {layout}=await timing();
  const {castVoice,lipSync}=await import('../src/server/pixel/sound.ts');
  const moves=['shake','stamp','tap','dash','slide','bite'];
  const egg={garnish:'葱花',soup:'鸡蛋面',shots:tableRead.shots.map((s,i)=>({...s,move:moves[i],
    line:s.line.replaceAll('香菜','葱花').replaceAll('牛肉面','鸡蛋面')}))};
  const board=readNoodles(directNoodles(egg,'鸡蛋面，别放葱花'));
  const film=layout(board,[2.03,1.62,1.32,2.1,1.91,2.9],20);
  film.shots.forEach((s,i)=>{
    assert.equal(s.stage!.move,moves[i]);
    assert.equal(s.stage!.garnish,'葱花');
    assert.equal(s.stage!.soup,'鸡蛋面');
    assert.equal(s.place,s.stage!.set);
    const sample=storyFrame(s);
    assert.ok(sample>=0&&sample<s.frames&&Number.isInteger(sample));
    if(i===3)assert.ok(sample>=.4*(s.frames-1)&&sample<.52*(s.frames-1));
    assert.equal(storyFrame({...s,stage:undefined}),Math.min(s.reveal+10,s.frames-5));
  });
  assert.throws(()=>directNoodles({...egg,shots:egg.shots.map((s,i)=>i===3?{...s,line:'给他少放点葱花'}:s)}));
  const pcm=Buffer.alloc(48000);
  for(let i=0;i<pcm.length;i+=2)pcm.writeInt16LE(Math.floor(10500*Math.sin(i*.026)),i);
  const bot=castVoice(pcm,'bot'),dog=castVoice(pcm,'dog');
  assert.equal(castVoice(pcm,'narrator'),pcm);
  assert.ok(dog.length<pcm.length&&bot.length>pcm.length);
  assert.deepEqual(bot,castVoice(pcm,'bot'));
  const lips=lipSync(bot);
  assert.ok(lips.some(x=>x>0)&&lips.every(x=>x>=0&&x<=4));
  assert.deepEqual(lipSync(Buffer.alloc(3200)),[0,0]);
});

test('continuous takes preserve words, cross unfinished cuts and keep the subtitle clock independent',async()=>{
  const {readBoard,textWidth,FPS}=await feature();
  const board=readBoard({...raw,shots:shots.map((s,i)=>({...s,lines:i===0?['一到秋天，']:i===1?
    ['叶绿素就开始减少，原本被遮住的黄色就显出来了。']:s.lines}))},45);
  const parts=passages(board);
  assert.equal(parts.length,7);
  assert.equal(parts[0].text,'一到秋天，叶绿素就开始减少，原本被遮住的黄色就显出来了。');
  assert.deepEqual(parts[0].cues.map(c=>c.shot),[0,1,1]);
  assert.equal(parts.map(p=>p.text).join(''),board.shots.flatMap(s=>s.lines).join(''));
  for(const p of parts){
    assert.equal(p.cues.map(c=>c.text).join(''),p.text);
    assert.ok(p.cues.every(c=>textWidth(c.text)<=19));
  }
  const pcm=parts.map((_,i)=>Buffer.alloc((i?5:8)*48000));
  const words=Array.from(parts[0].text.replace(/[，。]/g,''));
  const timing:import('../src/shared/demonstration.ts').CueTiming=new Map();
  const film=passageLayout(board,parts,pcm,45,[words.map((ch,i)=>[ch,i<4?i*.24:1.8+(i-4)*.22])],1,undefined,timing);
  assert.equal(timing.get(film.captions[1])?.('叶绿素'),film.speechStarts![0]+Math.round((1.8+3*.22)*FPS));
  assert.equal(timing.get(film.captions[1])?.('叶绿素就开始减少'),undefined);
  assert.equal(film.frames,45*FPS);
  assert.equal(film.speechStarts?.length,7);
  assert.equal(film.captions.length,15);
  assert.equal(film.shots[1].from,film.speechStarts![0]+Math.round(1.8*FPS));
  assert.equal(film.captions[1].startMs,Math.round(film.shots[1].from*1000/FPS));
  for(const [i,c] of film.captions.entries()){
    assert.ok(c.endMs>c.startMs&&c.endMs<=45000);
    if(i)assert.ok(c.startMs>=film.captions[i-1].endMs);
  }
  for(const [i,start] of film.speechStarts!.entries()){
    assert.ok(start+Math.ceil(pcm[i].length*FPS/48000)<=(film.speechStarts![i+1]??film.frames));
  }
  const fallback=passageLayout(board,parts,pcm,45,[],1);
  assert.equal(fallback.shots.at(-1)!.from+fallback.shots.at(-1)!.frames,45*FPS);
  assert.equal(fallback.captions.map(c=>c.text).join(''),film.captions.map(c=>c.text).join(''));
  assert.equal(fitSpeed(65,75,1,false),1);
  assert.ok(fitSpeed(80,75,1,false)>1);
  assert.throws(()=>passageLayout(board,parts,pcm.slice(1),45,[],1));
  assert.throws(()=>passageLayout(board,parts,pcm.map(()=>Buffer.alloc(9*48000)),45,[],1));
  const phrase='你听到的“AI Agent”，为什么总是记不住昨天的订单？';
  const cues=subtitleParts(phrase);
  assert.equal(cues.join(''),phrase);
  assert.ok(cues.every(c=>!/^([。！？”、，])/u.test(c)&&textWidth(c)<=19));
});

test('redubs share the script across engines but cache raw recordings by voice, engine, style and take',async()=>{
  const {voiceKey}=await import('../src/server/pixel/produce.ts');
  const {sameScript,sameSource,groupTakes}=await feature();
  const a={...settings,speech:defaultSpeech},b={...settings,speech:legacySpeech};
  assert.ok(sameScript(a,b)&&sameScript(a,settings));
  assert.ok(!sameSource(a,b)&&!sameSource(a,settings));
  assert.ok(!sameScript(a,{...b,voiceId:'another'}));
  assert.equal(groupTakes([{brief:a},{brief:b},{brief:settings}]).length,1);
  const key=voiceKey('hash','来一碗面。',defaultSpeech);
  assert.notEqual(key,voiceKey('hash','来一碗面。',legacySpeech));
  assert.notEqual(key,voiceKey('hash','来一碗面。',{...defaultSpeech,style:'clone'}));
  assert.notEqual(key,voiceKey('hash','来一碗面。',defaultSpeech,true));
  assert.equal(key,voiceKey('hash','来一碗面。',{...defaultSpeech,speed:1.1}));
  assert.deepEqual(readSpeech(undefined),defaultSpeech);
  for(const a of [null,[],{},'cosyvoice',{provider:'cloud'},{...defaultSpeech,style:'toString'},
    {...defaultSpeech,speed:NaN},{...defaultSpeech,speed:0},{...defaultSpeech,reference:'../../x'}])
    assert.throws(()=>readSpeech(a));
});

test('director allows an oral paragraph without turning subtitle boundaries into repeated speech requests',async()=>{
  const {directFilm}=await provider();
  const {editingReason}=await import('../src/server/pixel/edit.ts');
  const text='昨天还是满树的绿叶，怎么才过了一夜，就有几片变黄了呢？';
  const engine=async(prompt:string)=>{
    assert.match(prompt,/连贯口播/);
    assert.doesNotMatch(prompt,/9 到 13|两句旁白|每句必须|voice-1|cosyvoice|zipvoice/);
    return {value:{...raw,shots:shots.map((shot,i)=>({...shot,lines:i===0?text:[text]}))},usage:null};
  };
  const {board}=await directFilm({...settings,speech:defaultSpeech},'local-test',{deerflow:engine,deepseek:engine});
  assert.deepEqual(board.shots[0].lines,[text]);
  assert.equal(passages(board).length,shots.length);
  assert.ok(passages(board).every(p=>p.cues.length>1&&p.text===text));
  const {readBoard,readBrief}=await feature();
  const long=readBoard({...raw,shots:shots.map((shot,i)=>i===1?{...shot,lines:[text+text]}:shot)},45);
  assert.match(editingReason(long,45)!,/过长/);
  assert.throws(()=>readBrief({...settings,speech:{...defaultSpeech,speed:2}}));
  assert.equal(readBrief({...settings,speech:{...defaultSpeech,speed:1.15}}).speech?.speed,1.15);
});
