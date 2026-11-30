import { mergeSyncPayloads, validateSyncPayload } from '../domain/syncMerge';
import { applyMergedPayload, createSyncPayload } from '../storage/db';
import type { MergeStats } from '../types/ledger';

const normalize = (url: string) => url.replace(/\/+$/, '');
export async function testLanConnection(url: string, secret: string): Promise<{ updatedAt: string; transactionCount: number }> {
  const res = await fetch(`${normalize(url)}/health`, { headers: secret ? { Authorization: `Bearer ${secret}` } : {} });
  if (!res.ok) throw new Error(res.status === 401 ? '密钥错误或未授权' : `连接失败（HTTP ${res.status}）`);
  return res.json() as Promise<{ updatedAt: string; transactionCount: number }>;
}
export async function syncWithLan(url: string, secret: string, deviceId: string): Promise<{ stats: MergeStats; remoteStats?: MergeStats; syncedAt: string }> {
  const local = await createSyncPayload(deviceId);
  let res: Response;
  try { res = await fetch(`${normalize(url)}/api/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(secret ? { Authorization: `Bearer ${secret}` } : {}) }, body: JSON.stringify(local) }); }
  catch { throw new Error('无法连接局域网同步服务，请检查地址与网络'); }
  if (!res.ok) throw new Error(res.status === 401 ? '密钥错误或未授权' : `同步失败（HTTP ${res.status}）`);
  const body = await res.json() as { payload?: unknown; stats?: MergeStats };
  const checked = validateSyncPayload(body.payload);
  if (!checked.ok) throw new Error(`服务端返回无效数据：${checked.error}`);
  const merged = mergeSyncPayloads(local, checked.data);
  await applyMergedPayload(merged.payload);
  return { stats: merged.stats, remoteStats: body.stats, syncedAt: new Date().toISOString() };
}
