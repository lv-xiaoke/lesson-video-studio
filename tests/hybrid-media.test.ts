import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {prepareClip} from '../src/server/hybrid/media.ts';
import {generateLtx} from '../src/server/hybrid/ltx.ts';

function work(){
  const dir=resolve('data/test-hybrid-media',randomUUID());
  mkdirSync(dir,{recursive:true});
  return (name:string)=>join(dir,name);
}
const ffmpeg=(...args:string[])=>execFileSync('ffmpeg',['-nostdin','-n','-v','error',...args],{windowsHide:true});

test('local clips are normalized without carrying audio, changing source or replacing existing files',async()=>{
  const path=work(),source=path('raw.upload'),target=path('silent.mp4');
  ffmpeg('-f','lavfi','-i','color=c=red:size=96x64:duration=1:rate=12','-f','lavfi','-i','sine=duration=1',
    '-c:v','libx264','-c:a','aac','-f','mp4',source);
  const original=readFileSync(source);
  assert.deepEqual(await prepareClip(source,target),{frames:30,width:96,height:64});
  const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,avg_frame_rate,pix_fmt',
    '-of','json',target],{encoding:'utf8',windowsHide:true}));
  assert.deepEqual(streams,[{codec_name:'h264',avg_frame_rate:'30/1',pix_fmt:'yuv420p'}]);
  const normalized=readFileSync(target);
  assert.ok(normalized.indexOf('moov')<normalized.indexOf('mdat'));
  await assert.rejects(prepareClip(source,target),/转码失败/);
  assert.deepEqual(readFileSync(target),normalized);
  assert.deepEqual(readFileSync(source),original);
});

test('recorded clips without duration use a bounded decode and preserve the display ratio',async()=>{
  const path=work();
  const live=path('recording.mkv');
  writeFileSync(live,ffmpeg('-f','lavfi','-i','color=size=96x64:duration=1:rate=30',
    '-vf','setsar=4/3','-c:v','libx264','-f','matroska','pipe:1'));
  assert.deepEqual(await prepareClip(live,path('recording.mp4')),{frames:30,width:128,height:64});
});

test('local clips reject playlists, network paths, audio-only tracks and excessive duration',async()=>{
  const path=work(),target=path('invalid.mp4');
  const fake=path('bad.mp4');
  writeFileSync(fake,'#EXTM3U\n#EXTINF:4,\nfile:other.mp4\n');
  await assert.rejects(prepareClip(fake,target),/MP4/);
  await assert.rejects(prepareClip('//server/share/clip.mp4',target),/本机/);
  const audio=path('audio.mp4');
  ffmpeg('-f','lavfi','-i','sine=duration=1','-c:a','aac',audio);
  await assert.rejects(prepareClip(audio,target),/视频轨/);
  const long=path('long.mkv');
  ffmpeg('-f','lavfi','-i','color=size=16x16:rate=1:duration=121','-c:v','libx264',long);
  await assert.rejects(prepareClip(long,target),/120/);
  assert.equal(existsSync(target),false);
});

const demo='https://lightricks-ltx-video-distilled.hf.space';
const config=()=>Response.json({dependencies:[{api_name:'text_to_video',id:8,inputs:Array(13).fill(0)}]});
const input={prompt:'A small dog opens a book.',seed:42,frames:223};
function events(output:object,success=true){
  const data=new TextEncoder().encode('data: {"msg":"estimation"}\r\n\r\ndata: '+
    JSON.stringify({msg:'process_completed',event_id:'test-task',output,success})+'\n\n');
  return new Response(new ReadableStream({start(c){
    c.enqueue(data.slice(0,45)); c.enqueue(data.slice(45)); c.close();
  }}));
}
function fakeDemo(t:TestContext,...responses:Response[]){
  const calls:{url:string;options:RequestInit}[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,options:RequestInit)=>{
    calls.push({url,options});
    const response=responses.shift();
    if(!response)throw new Error('unexpected extra request');
    return response;
  });
  return calls;
}
const ticket=()=>Response.json({event_id:'test-task'});
const clipURL=demo+'/gradio_api/file=/tmp/gradio/clip.mp4';
const videoResult=(url=clipURL)=>events({data:[{video:{url}}]});

test('LTX uses a single anonymous text-only request, no redirect or credential propagation',async t=>{
  const target=work()('received.mp4');
  const mp4=Buffer.from('000000146674797069736f6d0000000069736f6d','hex');
  const calls=fakeDemo(t,config(),ticket(),videoResult(),new Response(new Uint8Array(mp4)));
  await generateLtx(input,target);
  assert.equal(calls.length,4);
  assert.equal(calls[0].url,demo+'/config');
  assert.equal(calls[1].url,demo+'/gradio_api/queue/join');
  const request=JSON.parse(String(calls[1].options.body));
  assert.equal(request.fn_index,8);
  assert.equal(request.data[0],input.prompt);
  assert.deepEqual(request.data.slice(2),[null,null,384,672,'text-to-video',7.5,9,42,false,1,true]);
  assert.equal(calls[2].url,demo+'/gradio_api/queue/data?session_hash='+request.session_hash);
  assert.equal(calls[3].url,clipURL);
  for(const {options} of calls){
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    assert.ok(options.signal);
    const headers=new Headers(options.headers);
    assert.equal(headers.has('Authorization')||headers.has('Cookie'),false);
  }
  assert.deepEqual(readFileSync(target),mp4);
});

test('LTX does not retry, switch or disclose provider error details after anonymous quota exhaustion',async t=>{
  const target=work()('refused.mp4');
  const calls=fakeDemo(t,config(),ticket(),events({error:'You have exceeded your ZeroGPU quota. Sensitive detail'},false));
  await assert.rejects(generateLtx({...input,frames:450},target),e=>
    e instanceof Error&&e.message.includes('免费额度')&&!e.message.includes('Sensitive'));
  assert.equal(JSON.parse(String(calls[1].options.body)).data[7],8.5);
  assert.equal(calls.length,3);
  assert.equal(existsSync(target),false);
});

test('LTX refuses invalid inputs before any network action and stops on a changed endpoint',async t=>{
  const target=work()('bad.mp4');
  const calls=fakeDemo(t,Response.json({dependencies:[]}));
  for(const change of [{prompt:' '},{seed:-1},{frames:NaN}]){
    await assert.rejects(generateLtx({...input,...change},target),/提示词/);
  }
  assert.equal(calls.length,0);
  await assert.rejects(generateLtx(input,target),/参数已变更/);
  assert.equal(calls.length,1);
  assert.equal(existsSync(target),false);
});

test('LTX rejects offsite downloads, oversized streams and invalid video results',async t=>{
  const target=work()('rejected.mp4');
  const calls=fakeDemo(t,config(),ticket(),videoResult('https://example.org/gradio_api/file=video.mp4'),
    new Response('x'.repeat(1024*1024+1)),
    config(),ticket(),videoResult(),new Response('x',{headers:{'content-length':String(65*1024*1024)}}),
    config(),ticket(),videoResult(),new Response('invalid'));
  await assert.rejects(generateLtx(input,target),/同站/);
  assert.equal(calls.length,3);
  await assert.rejects(generateLtx(input,target),/过大/);
  await assert.rejects(generateLtx(input,target),/过大/);
  await assert.rejects(generateLtx(input,target),/视频格式/);
  assert.equal(calls.length,12);
  assert.equal(existsSync(target),false);
});
