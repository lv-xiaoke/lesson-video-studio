import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ProjectStore,ConflictError,NotFoundError} from '../src/server/db/store.ts';
import {StudioStore} from '../src/server/studio/store.ts';
import {movieDir} from '../src/server/pixel/files.ts';
import {HybridStore,jobDir} from '../src/server/hybrid/store.ts';
import {captionIndices,directEdits,localDefaults,originalEdits,pending,uploadLimit} from '../src/shared/hybrid.ts';
import {examples,offlineBoard,previewFilm} from '../src/shared/storyboard.ts';
import type {Brief} from '../src/shared/pixel.ts';
import {GET,POST} from '../src/app/api/pixel/[id]/hybrid/route.ts';
import {GET as getFile,HEAD} from '../src/app/api/pixel/[id]/hybrid/[jobId]/route.ts';

const base='http://127.0.0.1:3000';
const size={frames:30,width:672,height:384};

function setup(t:TestContext){
  const holder=globalThis as typeof globalThis & {lessonStore?:ProjectStore};
  const previous=holder.lessonStore,prior=process.env.DATA_DIR;
  process.env.DATA_DIR=mkdtempSync(join(tmpdir(),'zhizhen-hybrid-'));
  const projects=new ProjectStore(':memory:');
  holder.lessonStore=projects;
  t.after(()=>{
    projects.close();
    holder.lessonStore=previous;
    if(prior===undefined)delete process.env.DATA_DIR;else process.env.DATA_DIR=prior;
  });
  const store=new HybridStore(projects),studio=new StudioStore(projects);
  const pixels=store.pixels;
  pixels.voices.create({id:'voice',name:'测试',hash:'a'.repeat(64),referenceText:'未发送的录音原文',durationSeconds:6,path:'no-audio.wav'});
  const brief:Brief={engine:'deerflow',prompt:examples[0],seconds:30};
  const film=previewFilm(offlineBoard(brief),brief);
  film.demonstrations=film.shots.map((_,i)=>i===0?
    {kind:'pages',source:'AI',claim:42,last:30,first:32,second:57,finish:80}:null);
  function movie(){
    const {id}=pixels.enqueue(brief,'offline');
    assert.equal(pixels.claim()?.id,id);
    mkdirSync(movieDir(id),{recursive:true});
    writeFileSync(join(movieDir(id),'timeline.json'),JSON.stringify(film));
    writeFileSync(join(movieDir(id),'film.mp4'),'original');
    pixels.finish(id);
    return id;
  }
  const id=movie(),context={params:Promise.resolve({id})};
  const url=base+'/api/pixel/'+id+'/hybrid';
  const local={action:'local',shot:0,local:localDefaults(film.shots[0])};
  const save={action:'save',name:'第一稿',edits:originalEdits(film)};
  const post=(data:unknown,origin=base)=>POST(new Request(url,{
    method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(data)
  }),context);
  function complete(){
    const item=store.claim()!;
    writeFileSync(join(jobDir(item.movieId,item.id),'film.mp4'),'0123456789');
    store.complete(item,size,'完成');
    return item;
  }
  return {id,context,url,store,studio,film,movie,complete,local,save,post};
}

test('layer defaults, direct view and saved revisions are independent of the original and each other',async t=>{
  const {id,context,url,store,film,complete,local,save,post}=setup(t);
  const {edits}=save,first=edits[0];
  assert.equal(first.layout,'original');
  assert.equal(first.number.text,'42');
  assert.equal(first.number.from,32);
  assert.equal(first.captions.visible,true);
  assert.ok(captionIndices(film,film.shots[0]).includes(0));
  const queued=await post(local);
  assert.equal(queued.status,202);
  const clip=complete();
  first.clipId=clip.id;
  first.layout='split';
  first.offset=size.frames-1;
  first.span={start:2,end:16};
  first.fit='cover';
  const invalid=structuredClone(save);
  invalid.edits[0].span={start:2,end:2};
  assert.equal((await post(invalid)).status,400);
  first.board={visible:true,title:'核对原书',text:'问答和页码'};
  first.number={visible:true,text:'30',from:42};
  first.captions={visible:false,lines:{0:'调整过的字幕'}};
  first.example={claim:56,last:31};
  const direct=directEdits(edits);
  assert.deepEqual(direct[0],{clipId:clip.id,layout:'replace',offset:0,fit:'contain',
    board:{...first.board,visible:false},number:{...first.number,visible:false},captions:{visible:true,lines:{}}});
  assert.equal(direct[1].layout,'original');
  const response=await post(save);
  assert.equal(response.status,201);
  const original=await response.json();
  assert.deepEqual(original.edits,edits);
  first.board.title='另一个标题';
  const next=store.save(id,{...save,name:'第二稿'});
  const state=store.state(id);
  assert.deepEqual(state.versions,[next,original]);
  assert.equal(store.version(id,original.id).edits[0].board.title,'核对原书');
  assert.equal(readFileSync(join(movieDir(id),'film.mp4'),'utf8'),'original');
  const fetched=await GET(new Request(url),context);
  assert.match(fetched.headers.get('cache-control')!,/no-store/);
  assert.deepEqual(await fetched.json(),state);
  assert.doesNotMatch(JSON.stringify(state),/no-audio\.wav|录音原文|input\.bin/);
});

test('only completed media for this movie and shot can be used, with offsets inside the clip',t=>{
  const {id,store,complete,movie,save,local}=setup(t);
  const other=movie();
  const job=store.enqueue(id,local);
  const edit={...save.edits[0],clipId:job.id,layout:'replace' as const};
  const edited=(index:number,offset=0)=>({...save,edits:save.edits.map((v,i)=>index===i?{...edit,offset}:v)});
  assert.throws(()=>store.save(id,edited(0)),/素材不可用/);
  assert.throws(()=>store.file(id,job.id),NotFoundError);
  complete();
  assert.throws(()=>store.save(id,edited(1)),/素材不可用/);
  assert.throws(()=>store.save(id,edited(0,size.frames)),/素材入点/);
  assert.throws(()=>store.save(other,edited(0)),/素材不可用/);
  assert.throws(()=>store.file(other,job.id),NotFoundError);
  const v=store.save(id,edited(0));
  const output={action:'export',versionId:v.id};
  assert.throws(()=>store.enqueue(other,output),NotFoundError);
  store.enqueue(id,output);
  assert.throws(()=>store.enqueue(id,output),ConflictError);
  const exported=complete();
  assert.equal(exported.versionId,v.id);
  edit.clipId=exported.id;
  assert.throws(()=>store.save(id,edited(0)),/素材不可用/);
  assert.throws(()=>jobDir(id,'../input.bin'),NotFoundError);
});

test('hybrid routes reject paid providers, arbitrary endpoints and out-of-range layer data before enqueue',async t=>{
  const {id,store,local,save,post,film}=setup(t);
  const remote={action:'ltx',shot:0,prompt:'A book',seed:42,anonymousOnly:true};
  const url='https://example.org/clip.mp4';
  for(const invalid of [null,[],{action:'paid',shot:0},{...remote,anonymousOnly:false},{...remote,endpoint:url},
      {...remote,apiKey:'blocked'},{...remote,seed:-1},{...remote,prompt:' '},{...local,shot:film.shots.length},
      {...local,local:{...local.local,src:url}},{...local,local:{...local.local,place:'unknown'}},
      {...save,edits:[]},{...save,name:' '},{action:'import',shot:0,name:'a.mp4'}]){
    assert.equal((await post(invalid)).status,400);
  }
  for(const correction of [{url},{clipId:url},{layout:'replace'},{layout:'other'},{fit:'url'},{offset:-1},
    {captions:{visible:true,lines:{[film.captions.length]:'越界'}}},{board:{...save.edits[0].board,visible:1}},
    {example:{claim:0,last:30}},{number:{...save.edits[0].number,from:film.shots[0].frames}}]){
    const edits=[{...save.edits[0],...correction},...save.edits.slice(1)];
    assert.equal((await post({...save,edits})).status,400);
  }
  assert.equal((await post(local,'https://example.org')).status,400);
  assert.deepEqual(store.jobs(id),[]);
  assert.deepEqual(store.state(id).versions,[]);
});

test('one active job per shot, increasing progress, explicit failure and no automatic retry after restart',t=>{
  const {id,local,store,save,studio}=setup(t);
  const saved=store.save(id,save);
  const first=store.enqueue(id,{action:'ltx',shot:0,anonymousOnly:true,prompt:'Animated book',seed:0});
  assert.ok(pending(first));
  assert.throws(()=>studio.remove('movie',id),ConflictError);
  assert.throws(()=>store.enqueue(id,local),ConflictError);
  const work=store.claim()!;
  assert.equal(work.id,first.id);
  assert.equal(work.status,'running');
  assert.ok(work.startedAt);
  assert.throws(()=>studio.remove('movie',id),ConflictError);
  assert.throws(()=>store.enqueue(id,local),ConflictError);
  const second=store.enqueue(id,{...local,shot:1});
  store.progress(work.id,.72);
  store.progress(work.id,.1);
  assert.equal(store.jobs(id).find(j=>j.id===work.id)?.progress,.72);
  store.recover();
  store.complete(work,size,'延迟到达的结果');
  const failed=store.jobs(id).find(j=>j.id===work.id)!;
  assert.equal(failed.status,'failed');
  assert.equal(failed.progress,0);
  assert.ok(typeof failed.elapsedMs==='number'&&failed.elapsedMs>=0);
  assert.match(failed.message,/中断/);
  assert.ok(!pending(failed));
  assert.equal(store.version(id,saved.id).name,save.name);
  const next=store.claim()!;
  assert.equal(next.id,second.id);
  store.complete(next,null,'转码失败');
  assert.equal(store.jobs(id)[0].message,'转码失败');
  assert.equal(store.jobs(id)[0].progress,0);
  assert.ok(store.jobs(id)[0].elapsedMs!>=0);
  assert.equal(store.claim(),undefined);
  assert.notEqual(store.enqueue(id,local).id,first.id);
});

test('binary import, seek/download and trash restoration respect movie visibility',async t=>{
  const {id,context,url,store,studio,complete,save}=setup(t);
  const upload=(query:string,size=4)=>POST(new Request(url+query,{method:'POST',body:'data',
    headers:{origin:base,'content-type':'application/octet-stream','content-length':String(size)}}),context);
  assert.equal((await upload('?name=test.mp4')).status,400);
  assert.equal((await upload('?shot=0&name=test.mp4',uploadLimit+1)).status,400);
  const r=await upload('?shot=0&name=folder%2Ftest.mp4');
  assert.equal(r.status,202);
  const clip=await r.json();
  assert.equal(clip.name,'test.mp4');
  assert.equal((await upload('?shot=0&name=other.mp4')).status,409);
  assert.equal(readFileSync(join(jobDir(id,clip.id),'input.bin'),'utf8'),'data');
  const media={params:Promise.resolve({id,jobId:clip.id})};
  const asset=url+'/'+clip.id;
  assert.equal((await getFile(new Request(asset),media)).status,404);
  complete();
  const partial=await getFile(new Request(asset,{headers:{range:'bytes=2-5'}}),media);
  assert.equal(partial.status,206);
  assert.equal(partial.headers.get('content-range'),'bytes 2-5/10');
  assert.equal(await partial.text(),'2345');
  const head=await HEAD(new Request(asset+'?download',{method:'HEAD'}),media);
  assert.equal(head.headers.get('content-length'),'10');
  assert.match(head.headers.get('content-disposition')!,/attachment/);
  assert.equal(head.body,null);
  assert.equal((await getFile(new Request(asset,{headers:{range:'bytes=12-'}}),media)).status,416);
  const version=store.save(id,save);
  studio.remove('movie',id);
  assert.equal((await GET(new Request(url),context)).status,404);
  assert.equal((await getFile(new Request(asset),media)).status,404);
  assert.throws(()=>store.save(id,save),NotFoundError);
  assert.throws(()=>store.enqueue(id,{action:'export',versionId:version.id}),NotFoundError);
  studio.restore('movie',id);
  assert.equal(store.state(id).versions[0].id,version.id);
  assert.equal((await HEAD(new Request(asset,{method:'HEAD'}),media)).status,200);
});
