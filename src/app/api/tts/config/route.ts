import { checkedSpeechConfig } from '@/server/providers/tts';
import { getStore } from '@/server/db';
import { errorResponse } from '@/server/http';
import type { SpeechProvider } from '@/shared/narration';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const id = params.get('projectId'); const project = id ? getStore().get(id) : undefined;
    if (id && !project) return Response.json({ error: '项目不存在' }, { status: 404 });
    const provider = params.get('provider') || (project ? project.lesson.speechProvider : 'cosyvoice');
    if (provider && !['tencent', 'minimax', 'zipvoice', 'cosyvoice'].includes(provider)) throw new Error('配音服务不正确');
    const config = await checkedSpeechConfig(provider as SpeechProvider | undefined);
    return Response.json(config);
  } catch (error) { return errorResponse(error); }
}
