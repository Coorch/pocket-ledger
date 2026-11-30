import { mergeSyncPayloads, validateSyncPayload } from '../domain/syncMerge';
import { applyMergedPayload, createSyncPayload } from '../storage/db';
import type { MergeStats } from '../types/ledger';

const API = 'https://api.github.com';
const FILE = 'pocket-ledger-sync.json';
type Gist = { id: string; files: Record<string, { content?: string; raw_url?: string; truncated?: boolean }> };
async function request<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try { res = await fetch(`${API}${path}`, { ...init, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...init.headers } }); }
  catch { throw new Error('无法连接 GitHub，请检查网络'); }
  if (!res.ok) { const msg = res.status === 401 ? 'GitHub Token 无效' : res.status === 403 ? 'GitHub Token 权限不足或请求受限' : res.status === 404 ? 'Gist 不存在或无权访问' : `GitHub 请求失败（HTTP ${res.status}）`; throw new Error(msg); }
  return res.json() as Promise<T>;
}
export async function testGithubGistConnection(token: string, gistId: string): Promise<void> {
  if (!token.trim()) throw new Error('请填写 GitHub Token');
  const id = gistId.trim();
  await request(id ? `/gists/${encodeURIComponent(id)}` : '/gists?per_page=1', token.trim());
}

async function findOrCreate(token: string, gistId: string, initial: string): Promise<Gist> {
  if (gistId) return request<Gist>(`/gists/${gistId}`, token);
  const list = await request<Gist[]>('/gists?per_page=100', token);
  const found = list.find(g => g.files[FILE]);
  if (found) return request<Gist>(`/gists/${found.id}`, token);
  return request<Gist>('/gists', token, { method: 'POST', body: JSON.stringify({ public: false, description: '轻记 PocketLedger 同步数据', files: { [FILE]: { content: initial } } }) });
}
export async function syncWithGithubGist(token: string, gistId: string, deviceId: string): Promise<{ gistId: string; stats: MergeStats; syncedAt: string }> {
  if (!token.trim()) throw new Error('请填写 GitHub Token');
  const local = await createSyncPayload(deviceId);
  const gist = await findOrCreate(token.trim(), gistId.trim(), JSON.stringify(local));
  const file = gist.files[FILE];
  let remote = local;
  if (file) {
    const content = file.truncated && file.raw_url ? await fetch(file.raw_url).then(r => r.text()) : file.content ?? (file.raw_url ? await fetch(file.raw_url).then(r => r.text()) : '');
    if (content) { let raw: unknown; try { raw = JSON.parse(content); } catch { throw new Error('远端 Gist 不是有效 JSON'); } const valid = validateSyncPayload(raw); if (!valid.ok) throw new Error(valid.error); remote = valid.data; }
  }
  const merged = mergeSyncPayloads(local, remote);
  await applyMergedPayload(merged.payload);
  await request<Gist>(`/gists/${gist.id}`, token.trim(), { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(merged.payload, null, 2) } } }) });
  return { gistId: gist.id, stats: merged.stats, syncedAt: new Date().toISOString() };
}
