import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProjectStore } from '../src/server/db/store.ts';
import { VoiceStore } from '../src/server/voices/store.ts';
import { SpeechStore } from '../src/server/narration/store.ts';
import { createExampleLesson, parseLesson } from '../src/shared/lesson.ts';
import { normalizeAiResult } from '../src/shared/ai-validation.ts';
import { defaultSpeech, legacySpeech, COSYVOICE_MODEL } from '../src/shared/local-speech.ts';
import { splitLocalText } from '../src/server/voices/audio.ts';
import { narrationSignature, providerForModel, voiceOf, ZIPVOICE_MODEL, canGenerateScenes } from '../src/shared/narration.ts';

test('project speech service survives parsing and AI lesson/rewrite application', () => {
  const source = { ...createExampleLesson(), speechProvider: 'zipvoice' as const };
  assert.equal(parseLesson(source).speechProvider, 'zipvoice');
  assert.throws(() => parseLesson({ ...source, speechProvider: 'bad' }), /配音服务/);
  const scene = { ...source.scenes[0], kind: 'title' };
  assert.equal(normalizeAiResult({ title: '课程', scenes: [scene] }, { kind: 'lesson', topic: '测试', audience: '学生', targetSeconds: 60 }, source).speechProvider, 'zipvoice');
  assert.equal(normalizeAiResult({ scene }, { kind: 'scene', sceneId: 'intro', instruction: '改写' }, source).speechProvider, 'zipvoice');
});

test('local engine is routed explicitly and never silently assigns a cloud voice', () => {
  assert.equal(providerForModel(ZIPVOICE_MODEL), 'zipvoice');
  assert.equal(providerForModel('speech-2.6-hd'), 'minimax');
  assert.equal(voiceOf(createExampleLesson().scenes[0], 'zipvoice').voiceId, '');
});
test('bulk generation only validates requested missing scenes, not archived voices with cached audio', () => {
  const lesson = createExampleLesson();
  lesson.scenes[0].voice = { voiceId: 'archived', speed: 1 };
  lesson.scenes[1].voice = { voiceId: 'active', speed: 1 };
  const config = { provider: 'zipvoice' as const, model: ZIPVOICE_MODEL, configured: true, pricePer10k: 0 };
  assert.equal(canGenerateScenes(lesson.scenes, ['compare'], config, ['active']), true);
  assert.equal(canGenerateScenes(lesson.scenes, ['intro', 'compare'], config, ['active']), false);
  assert.equal(canGenerateScenes(lesson.scenes, ['compare'], null, ['active']), false);
});

test('archived voice rejects new jobs atomically but frozen jobs and cached audio survive', () => {
  const projects = new ProjectStore(':memory:');
  try {
    const voices = new VoiceStore(projects); const speech = new SpeechStore(projects);
    const voice = voices.create({ name: '讲师', path: 'voices/test/reference.wav', referenceText: '录音文字', durationSeconds: 5, hash: 'a'.repeat(64) });
    const project = projects.create('本地配音');
    const lesson = { ...project.lesson, speechProvider: 'zipvoice' as const };
    lesson.scenes.forEach(s => { s.voice = { voiceId: voice.id, speed: 1 }; });
    const saved = projects.save(project.id, lesson, project.version);
    const job = speech.enqueue(saved.id, saved.version, ['intro'], { model: ZIPVOICE_MODEL, pricePer10k: null }).jobs[0];
    assert.equal(job.referenceHash, 'a'.repeat(64));
    voices.rename(voice.id, '新名称');
    assert.equal(voices.get(voice.id)?.hash, job.referenceHash);
    voices.archive(voice.id);
    assert.throws(() => speech.enqueue(saved.id, saved.version, ['compare', 'summary'], { model: ZIPVOICE_MODEL, pricePer10k: null }), /停用/);
    assert.equal(speech.list(saved.id).jobs.length, 1);
    assert.ok(voices.get(job.voice.voiceId));
    const claimed = speech.claim()!;
    speech.complete(claimed.id, { path: 'test.wav', durationSeconds: 4, bytes: 100, usageCharacters: null });
    assert.equal(speech.ready(saved, ZIPVOICE_MODEL).length, 1);
    assert.equal(voices.list().length, 0);
    assert.equal(voices.list(true).length, 1);
  } finally { projects.close(); }
});

test('preview tasks retain voice identity and recover interrupted generation as failed', () => {
  const projects = new ProjectStore(':memory:');
  try {
    const voices = new VoiceStore(projects);
    const voice = voices.create({ name: '测试', path: 'voices/a/reference.wav', referenceText: '你好', durationSeconds: 4, hash: 'b'.repeat(64) });
    const preview = voices.preview(voice.id, '这是一句试听。');
    assert.deepEqual(preview.speech, defaultSpeech);
    assert.equal(voices.claim()?.id, preview.id);
    const second=voices.preview(voice.id, '这是一句试听。',legacySpeech);
    assert.deepEqual(voices.claim()?.speech,legacySpeech);
    assert.notEqual(second.id,preview.id);
    voices.recoverInterrupted();
    assert.equal(voices.getPreview(voice.id, preview.id)?.status, 'failed');
    voices.archive(voice.id);
    assert.throws(() => voices.preview(voice.id, '测试'), /停用/);
    assert.throws(() => voices.preview('missing', '测试'), /不存在/);
  } finally { projects.close(); }
});

test('new courses select CosyVoice 3 and bind the local profile without sharing audio across styles',()=>{
  const projects=new ProjectStore(':memory:');
  try {
    const course=projects.create('连贯口播');
    assert.equal(course.lesson.speechProvider,'cosyvoice');
    assert.equal(providerForModel(COSYVOICE_MODEL),'cosyvoice');
    const engine={model:COSYVOICE_MODEL,pricePer10k:0};
    const store=new SpeechStore(projects);
    const voice=new VoiceStore(projects).create({name:'讲师',referenceText:'录音文字',durationSeconds:5,
      path:'voices/test/reference.wav', hash:'d'.repeat(64)});
    const s=course.lesson.scenes[0];
    s.voice={voiceId:voice.id,speed:1,style:'explain'};
    const saved=projects.save(course.id,course.lesson,course.version);
    assert.equal(saved.lesson.scenes[0].voice?.style,'explain');
    assert.throws(()=>parseLesson({...course.lesson,scenes:[{...s,voice:{...s.voice,style:'bad'}}]}));
    const job=store.enqueue(saved.id,saved.version,[s.id],engine).jobs[0];
    assert.equal(job.referenceHash,voice.hash);
    assert.equal(job.voice.style,'explain');
    assert.equal(job.signature,narrationSignature(s,'cosyvoice'));
    assert.notEqual(job.signature,narrationSignature(s,'zipvoice'));
    assert.equal(store.claim()?.id,job.id);
    store.complete(job.id,{path:'test.wav',durationSeconds:4,bytes:100,usageCharacters:50});
    assert.equal(store.ready(saved,COSYVOICE_MODEL).length,1);
    assert.equal(store.ready(saved,ZIPVOICE_MODEL).length,0);
    s.voice.style='story';
    const changed=projects.save(course.id,course.lesson,saved.version);
    assert.equal(store.ready(changed,COSYVOICE_MODEL).length,0);
    assert.equal(store.enqueue(changed.id,changed.version,[s.id],engine).jobs[0].voice.style,'story');
  }finally{projects.close()}
});

test('the local segmenter keeps short sentences together and avoids an isolated final word',()=>{
  const phrase='昨天点面，记得吗？别放香菜。今天，还是老样子。';
  assert.deepEqual(splitLocalText(phrase,80),[phrase]);
  const text=phrase.repeat(7);
  const chunks=splitLocalText(text,80);
  assert.equal(chunks.join(''),text);
  assert.ok(chunks.every(s=>Array.from(s).length<=80&&s.length>=12));
  assert.throws(()=>splitLocalText(text,0));
});
