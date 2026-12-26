import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { VoicePreview } from '../../shared/voices.ts';
import { legacySpeech,localModel } from '../../shared/local-speech.ts';
import { managedPath } from '../storage/index.ts';
import { synthesizeCosyVoice } from '../providers/tts/cosyvoice.ts';
import { synthesizeZipVoice } from '../providers/tts/zipvoice.ts';
import { VoiceStore } from './store.ts';
export async function processVoicePreview(job: VoicePreview, store: VoiceStore) {
  const voice = store.get(job.voiceId);
  if (!voice) throw new Error('本地音色资料缺失，请重新选择音色');
  const speech = job.speech ?? legacySpeech;
  const synthesize = speech.provider === 'cosyvoice' ? synthesizeCosyVoice : synthesizeZipVoice;
  const result = await synthesize({ id: job.id, projectId: '', sceneId: '', version: 0, signature: '', model: localModel(speech.provider), text: job.text, voice: { voiceId: job.voiceId, speed: speech.speed, style: speech.style }, referenceHash: voice.hash, pricePer10k: 0, status: 'running', error: null, createdAt: job.createdAt }, store);
  const path = `voices/${job.voiceId}/previews/${job.id}.wav`;
  await mkdir(dirname(managedPath(path)), { recursive: true }); await writeFile(managedPath(path), result.audio, { flag: 'wx' });
  store.updatePreview({ ...job, status: 'succeeded', path, durationSeconds: result.durationSeconds });
}
