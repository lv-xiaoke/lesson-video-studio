import { getStore } from '@/server/db';
import { SpeechStore } from '@/server/narration/store';
import { checkedSpeechConfig } from '@/server/providers/tts';
import { errorResponse, localMutation } from '@/server/http';
import { isLocalProvider } from '@/shared/local-speech';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ projectId: string }> };
export async function GET(_request: Request, context: Context) {
  const { projectId } = await context.params;
  if (!getStore().get(projectId)) return Response.json({ error: '项目不存在' }, { status: 404 });
  const state = new SpeechStore(getStore()).list(projectId);
  return Response.json({ ...state, assets: state.assets.map(asset => ({ ...asset, path: '' })) });
}
export async function POST(request: Request, context: Context) {
  try {
    localMutation(request); const { projectId } = await context.params;
    const project = getStore().get(projectId);
    if (!project) return Response.json({ error: '项目不存在' }, { status: 404 });
    const config = await checkedSpeechConfig(project.lesson.speechProvider);
    if (isLocalProvider(config.provider) && !config.configured) throw new Error(config.reason);
    if (!config.configured) throw new Error(config.provider === 'tencent'
      ? '尚未配置腾讯云。请在 .env.local 填写 TENCENT_SECRET_ID 和 TENCENT_SECRET_KEY，并重启 Web 和 Worker'
      : '尚未配置 MiniMax。请在 .env.local 填写 MINIMAX_API_KEY，并重启 Web 和 Worker');
    const body = await request.json();
    if (body.force !== undefined && typeof body.force !== 'boolean') throw new Error('重做参数不正确');
    return Response.json(new SpeechStore(getStore()).enqueue(projectId, body.version, body.sceneIds, config, body.force === true), { status: 202 });
  } catch (error) { return errorResponse(error); }
}
