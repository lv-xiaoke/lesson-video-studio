import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { COSYVOICE_MODEL, readStyle, type VoiceStyle } from '../../../shared/local-speech.ts';
import type { SpeechConfig, SpeechJob } from '../../../shared/narration.ts';
import { getStore } from '../../db/index.ts';
import { managedPath } from '../../storage/index.ts';
import { adjustSpeech, pcmWav, splitLocalText, wavInfo } from '../../voices/audio.ts';
import { VoiceStore } from '../../voices/store.ts';

function paths() {
  const home = resolve(/* turbopackIgnore: true */ process.env.COSYVOICE_HOME || '../../deerflow/.local/cosy3');
  const python = join(home, process.platform === 'win32' ? 'env/Scripts/python.exe' : 'env/bin/python');
  const script = resolve(/* turbopackIgnore: true */ 'tools/cosyvoice/engine.py');
  return { home, python, script };
}
export function cosyVoiceConfig(): SpeechConfig {
  const { home, python, script } = paths();
  const required = ['upstream/cosyvoice/cli/cosyvoice.py','upstream/third_party/Matcha-TTS/matcha/utils/audio.py',
    'model/cosyvoice3.yaml','model/llm.pt','model/flow.pt','model/hift.pt','model/speech_tokenizer_v3.onnx',
    'model/campplus.onnx','model/CosyVoice-BlankEN/model.safetensors','model/CosyVoice-BlankEN/config.json',
    'model/CosyVoice-BlankEN/merges.txt','model/CosyVoice-BlankEN/vocab.json','model/CosyVoice-BlankEN/tokenizer_config.json'];
  // These assets are supplied by the machine running the worker, never copied
  // into the Next.js server bundle (which also imports this status check).
  const configured = existsSync(/* turbopackIgnore: true */ python)
    && existsSync(/* turbopackIgnore: true */ script)
    && required.every(name => existsSync(/* turbopackIgnore: true */ join(home, name)));
  return { provider: 'cosyvoice', model: COSYVOICE_MODEL, configured, pricePer10k: 0,
    ...(!configured ? { reason: '未找到完整的 CosyVoice 3 环境。请检查 COSYVOICE_HOME 或切换到 ZipVoice。' } : {}) };
}

type Input = { reference: string; hash: string; transcript: string; text: string; style: VoiceStyle; seed: number };
const failure = 'CosyVoice 3 合成失败，请检查本机模型、参考录音和显卡状态。';
const errors: Record<string,string> = {
  cuda: 'CosyVoice 3 未检测到可用的 NVIDIA 显卡，请检查 CUDA 环境或选择 ZipVoice。',
  oom: 'CosyVoice 3 显存不足，请释放显存后重试，或选择 ZipVoice。',
};

// Only the serial worker calls this bridge. Keep one model warm across a batch,
// never start it from a configuration check, and release it when the queue drains.
class CosyEngine {
  child: ChildProcessWithoutNullStreams;
  pending?: { resolve: (pcm: Buffer) => void; reject: (err: Error) => void };
  timeout?: ReturnType<typeof setTimeout>;
  constructor() {
    const { home, python, script } = paths();
    const env: NodeJS.ProcessEnv = { NODE_ENV: process.env.NODE_ENV || 'production', PYTHONUTF8: '1', PYTHONNOUSERSITE: '1' };
    for (const key of ['Path','PATH','SystemRoot','SystemDrive','TEMP','TMP','USERPROFILE','HOME','APPDATA',
        'LOCALAPPDATA','PROGRAMDATA','ProgramFiles','ProgramFiles(x86)','CUDA_PATH','CUDA_VISIBLE_DEVICES','LD_LIBRARY_PATH','LANG']) {
      if (process.env[key]) env[key] = process.env[key];
    }
    this.child = spawn(/* turbopackIgnore: true */ python, ['-B','-u',script], { cwd: home, env, windowsHide: true, stdio:'pipe' });
    const lines = createInterface({ input: this.child.stdout });
    this.child.stderr.resume();
    const bail = () => this.stop(failure);
    this.child.once('error', bail);
    this.child.once('close', bail);
    this.child.stdin.on('error', bail);
    this.child.stdout.on('error', bail);
    lines.on('line', line => {
      const waiter = this.pending;
      if (!waiter) return;
      try {
        const data = JSON.parse(line);
        if (data.error) return this.stop(Object.hasOwn(errors,data.error) ? errors[data.error] : failure);
        if (typeof data.pcm !== 'string' || data.pcm.length > 8_000_000) return bail();
        const pcm = Buffer.from(data.pcm, 'base64');
        if (pcm.length < 12000 || pcm.length % 2) return bail();
        clearTimeout(this.timeout);
        this.pending = undefined;
        this.timeout = setTimeout(() => this.stop(), 30_000);
        this.timeout.unref();
        waiter.resolve(pcm);
      } catch { bail(); }
    });
  }
  run(input: Input): Promise<Buffer> {
    if (this.pending) throw new Error('CosyVoice 3 正在合成，请稍后重试。');
    clearTimeout(this.timeout);
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
      this.timeout = setTimeout(() => this.stop('CosyVoice 3 等待超时，请检查显存和本地运行环境。'), 300_000);
      this.child.stdin.write(JSON.stringify(input)+'\n');
    });
  }
  stop(reason = failure) {
    if (engine === this) engine = undefined;
    clearTimeout(this.timeout);
    this.pending?.reject(new Error(reason));
    this.pending = undefined;
    if (this.child.exitCode !== null || this.child.killed) return;
    this.child.stdin.end();
    if (reason !== failure || this.child.stdin.destroyed) this.child.kill();
  }
}
let engine: CosyEngine | undefined;
export function releaseCosyVoice() { engine?.stop(); }

export async function synthesizeCosyVoice(job: SpeechJob, voices = new VoiceStore(getStore()), seed = 163) {
  const config = cosyVoiceConfig();
  if (!config.configured) throw new Error(config.reason);
  if (job.model !== COSYVOICE_MODEL) throw new Error('配音模型与本地任务不一致');
  // Queued work pins the original hash even if the voice was later archived.
  const voice = voices.get(job.voice.voiceId);
  if (!voice || job.referenceHash !== voice.hash) throw new Error('参考音色已变更，请重新选择音色');
  const style = readStyle(job.voice.style ?? 'natural');
  const parts: Buffer[] = [];
  for (const [i,text] of splitLocalText(job.text, 80).entries()) {
    if (!text.trim()) continue;
    if (parts.length) parts.push(Buffer.alloc(4800));
    engine ??= new CosyEngine();
    parts.push(await engine.run({ reference: managedPath(voice.path), hash: voice.hash, transcript: voice.referenceText,
      style, text: text.trim(), seed: seed + i }));
  }
  const audio = await adjustSpeech(pcmWav(Buffer.concat(parts)), job.voice.speed);
  return { audio, durationSeconds: wavInfo(audio).durationSeconds, usageCharacters: Array.from(job.text).length, format: 'wav' as const };
}
