'use client';
import { useEffect, useState } from 'react';
import { localModels, voiceStyles, legacySpeech, speechLabel, type LocalProvider, type LocalSpeech, type VoiceStyle } from '@/shared/local-speech';
import type { VoicePreview } from '@/shared/voices';
import type { SpeechConfig } from '@/shared/narration';
import { request } from '../editor/api';
import ui from './speech.module.css';

type Options = { value: LocalSpeech; onChange: (v: LocalSpeech) => void; disabled?: boolean };

export function SpeechFields({ value, onChange, disabled }: Options) {
  const cosy = value.provider === 'cosyvoice';
  return <div className={ui.fields}>
    <label>配音模型
      <select disabled={disabled} value={value.provider} onChange={e => onChange({
        ...value, provider: e.target.value as LocalProvider, style: 'natural',
      })}>
        {Object.entries(localModels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    {cosy && <label>配音风格
      <select disabled={disabled} value={value.style} onChange={e => onChange({ ...value, style: e.target.value as VoiceStyle })}>
        {Object.entries(voiceStyles).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>}
    <label className={ui.pace}><span>语速 <b>{value.speed.toFixed(2)}×</b></span>
      <input type="range" min="0.85" max="1.15" step="0.05" aria-label="配音语速" aria-valuetext={value.speed+' 倍'}
        value={value.speed} disabled={disabled} onChange={e => onChange({ ...value, speed: Number(e.target.value) })}/>
    </label>
  </div>;
}

export function useSpeechPreview(speech: LocalSpeech, text: string) {
  const [preview, setPreview] = useState<VoicePreview>();
  const [previous, setPrevious] = useState<VoicePreview>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [config, setConfig] = useState<SpeechConfig>();
  useEffect(() => {
    let active = true;
    request<SpeechConfig>('/api/tts/config?provider='+speech.provider)
      .then(data => { if (active) setConfig(data); })
      .catch(() => { if (active) setConfig(undefined); });
    return () => { active = false; };
  }, [speech.provider]);
  const pending = preview?.status === 'queued' || preview?.status === 'running';
  useEffect(() => {
    if (!preview || !pending) return;
    let active = true;
    const poll = async () => {
      try {
        const data = await request<VoicePreview>('/api/voices/'+preview.voiceId+'/previews/'+preview.id, {cache:'no-store'});
        if (active) { setError(''); setPreview(data); }
      } catch {
        if (active) { setError('暂时无法读取试听进度，正在重试…'); timer = setTimeout(poll, 4000); }
      }
    };
    let timer = setTimeout(poll, 1800);
    return () => { active = false; clearTimeout(timer); };
  }, [preview, pending]);
  const busy = sending || pending;
  async function listen(voiceId: string) {
    if (busy || !voiceId || !text.trim()) return;
    setSending(true);
    setError('');
    // Keep one comparable take for listening back-to-back. Never pair different
    // text or different speakers as if they were a model comparison.
    const comparable = (take?: VoicePreview) => take?.status === 'succeeded' && take.voiceId === voiceId &&
      take.text === text.trim() && speechLabel(take.speech ?? legacySpeech) !== speechLabel(speech);
    setPrevious(comparable(preview) ? preview : comparable(previous) ? previous : undefined);
    setPreview(undefined);
    try {
      const job = await request<VoicePreview>('/api/voices/'+voiceId+'/previews', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text:text.trim(), speech}),
      });
      setConfig(undefined);
      setPreview(job);
    } catch (e) { setError(e instanceof Error ? e.message : '提交试听失败'); }
    finally { setSending(false); }
  }
  const issue = config?.provider === speech.provider && !config.configured ? config.reason : '';
  const notice = error || (preview?.status === 'failed' ? preview.error : '') || issue;
  const status = sending ? '正在提交…' : preview?.status === 'queued' ? '本机试听已排队…' :
    pending ? '正在本机合成，首次加载模型需要一点时间…' : '';
  return { preview, previous, busy, listen, notice, status };
}

export function pauseOtherMedia(current: HTMLMediaElement) {
  document.querySelectorAll('audio,video').forEach(media => { if (media !== current) (media as HTMLMediaElement).pause(); });
}

export function PreviewResult({ result }: { result: ReturnType<typeof useSpeechPreview> }) {
  const { notice, status, preview, previous } = result;
  return <>
    {notice && <div className={ui.error} role="alert">{notice}</div>}
    {status && <div className={ui.note} role="status">{status}</div>}
    {[preview, previous].map((take, i) => take?.status === 'succeeded' && <div className={ui.player} key={take.id}>
      <div>{i ? '对照' : '试听'} · {speechLabel(take.speech ?? legacySpeech)} · {take.durationSeconds?.toFixed(1)} 秒</div>
      <audio controls preload="metadata" aria-label={i ? '上一次合成试听' : '最新合成试听'}
        src={'/api/voices/'+take.voiceId+'/previews/'+take.id+'?audio=1'} onPlay={e => pauseOtherMedia(e.currentTarget)}/>
    </div>)}
  </>;
}

export function LocalSpeechControls({ voiceId, sample, ...props }: Options & {voiceId?: string; sample?: string}) {
  const [text, setText] = useState(sample?.slice(0, 200) || '昨天点面，小柯基特意交代助手，千万别放香菜。今天刚开了个新对话，助手又问，香菜要加吗？');
  const result = useSpeechPreview(props.value, text);
  return <div className={ui.panel}>
    <SpeechFields {...props}/>
    <div className={ui.note}>成片会按目标时长微调语速。试听仅在本机合成。</div>
    <div className={ui.sample}>
      <textarea aria-label="试听文案" maxLength={200} rows={2} value={text} onChange={e=>setText(e.target.value)} />
      <button type="button" disabled={props.disabled || result.busy || !text.trim() || !voiceId}
        onClick={()=>voiceId && void result.listen(voiceId)}>{result.busy ? '合成中…' : '生成试听'}</button>
    </div>
    <PreviewResult result={result}/>
  </div>;
}
