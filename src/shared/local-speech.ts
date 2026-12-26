export const COSYVOICE_MODEL = 'fun-cosyvoice3-0.5b-2512';
export const ZIPVOICE_MODEL = 'zipvoice-distill-int8-v1';
export const localModels = { cosyvoice: 'CosyVoice 3', zipvoice: 'ZipVoice' } as const;
export const voiceStyles = {
  natural: '自然讲述',
  clone: '原音色克隆',
  explain: '轻松科普',
  story: '剧情演绎',
} as const;
export type VoiceStyle = keyof typeof voiceStyles;
export type LocalProvider = keyof typeof localModels;
export type LocalSpeech = { provider: LocalProvider; style: VoiceStyle; speed: number };
export const defaultSpeech: LocalSpeech = { provider: 'cosyvoice', style: 'natural', speed: 1 };
// A saved job without a model predates the selector. Never reinterpret it as a new job.
export const legacySpeech: LocalSpeech = { ...defaultSpeech, provider: 'zipvoice' };
export const localModel = (provider: LocalProvider) => provider === 'cosyvoice' ? COSYVOICE_MODEL : ZIPVOICE_MODEL;
export function isLocalProvider(value: unknown): value is LocalProvider {
  return value === 'cosyvoice' || value === 'zipvoice';
}
export function readStyle(value: unknown): VoiceStyle {
  if (typeof value !== 'string' || !Object.hasOwn(voiceStyles, value)) throw new Error('配音风格不正确');
  return value as VoiceStyle;
}
export function readSpeech(value: unknown): LocalSpeech {
  if (value === undefined) return { ...defaultSpeech };
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !['provider','style','speed'].includes(key))) throw new Error('本地配音设置无效');
  const { provider, style, speed } = value as Record<string, unknown>;
  if (!isLocalProvider(provider)) throw new Error('请选择本地配音模型');
  const rate = speed === undefined ? 1 : speed;
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < .5 || rate > 2) throw new Error('语速应为 0.5～2 倍');
  const tone = style === undefined ? defaultSpeech.style : readStyle(style);
  return { provider, style: provider === 'zipvoice' ? 'natural' : tone, speed: rate };
}
export function speechLabel(s: LocalSpeech) {
  return [localModels[s.provider], ...(s.provider === 'cosyvoice' ? [voiceStyles[s.style]] : []), s.speed + '×'].join(' · ');
}
