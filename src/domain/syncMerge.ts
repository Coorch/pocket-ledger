import type { Category, MergeStats, SyncPayload, Transaction, TransactionType } from '../types/ledger';

function compareTimestamp(a: string, b: string): number {
  const at = Date.parse(a), bt = Date.parse(b);
  return Number.isNaN(at) || Number.isNaN(bt) ? a.localeCompare(b) : at - bt;
}

function mergeRecords<T extends { id: string; updatedAt: string; deletedAt: string | null }>(local: T[], remote: T[]) {
  const result = new Map(local.map(item => [item.id, item]));
  let added = 0, updated = 0, skipped = 0;
  for (const incoming of remote) {
    const current = result.get(incoming.id);
    if (!current) { result.set(incoming.id, incoming); added++; continue; }
    const comparison = compareTimestamp(incoming.updatedAt, current.updatedAt);
    if (comparison > 0 || (comparison === 0 && incoming.deletedAt !== null && current.deletedAt === null)) {
      result.set(incoming.id, incoming); updated++;
    } else skipped++;
  }
  return { records: [...result.values()].sort((a, b) => a.id.localeCompare(b.id)), added, updated, skipped };
}

export function mergeSyncPayloads(local: SyncPayload, remote: SyncPayload): { payload: SyncPayload; stats: MergeStats } {
  const tx = mergeRecords(local.transactions, remote.transactions);
  const cat = mergeRecords(local.categories, remote.categories);
  return {
    payload: { schemaVersion: 1, exportedAt: new Date().toISOString(), deviceId: local.deviceId, transactions: tx.records, categories: cat.records },
    stats: { txAdded: tx.added, txUpdated: tx.updated, txSkipped: tx.skipped, catAdded: cat.added, catUpdated: cat.updated, catSkipped: cat.skipped },
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNullableString = (v: unknown): v is string | null => v === null || isString(v);
const isType = (v: unknown): v is TransactionType => v === 'expense' || v === 'income';
function validTransaction(v: unknown): v is Transaction {
  return isRecord(v) && isString(v.id) && isType(v.type) && Number.isSafeInteger(v.amountCents) && Number(v.amountCents) > 0 &&
    isString(v.categoryId) && /^\d{4}-\d{2}-\d{2}$/.test(String(v.date)) && isString(v.note) && isString(v.createdAt) &&
    isString(v.updatedAt) && isNullableString(v.deletedAt) && isString(v.deviceId);
}
function validCategory(v: unknown): v is Category {
  return isRecord(v) && isString(v.id) && isString(v.name) && isType(v.type) && isString(v.icon) && /^#[0-9a-fA-F]{6}$/.test(String(v.color)) &&
    typeof v.isDefault === 'boolean' && typeof v.hidden === 'boolean' && Number.isInteger(v.sortOrder) && isString(v.updatedAt) && isNullableString(v.deletedAt);
}

export function validateSyncPayload(raw: unknown): { ok: true; data: SyncPayload } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: '同步文件不是有效的 JSON 对象' };
  if (raw.schemaVersion !== 1) return { ok: false, error: '不支持的同步文件版本' };
  if (!isString(raw.exportedAt) || !isString(raw.deviceId)) return { ok: false, error: '同步文件缺少导出时间或设备 ID' };
  if (!Array.isArray(raw.transactions) || !raw.transactions.every(validTransaction)) return { ok: false, error: '同步文件包含无效账单记录' };
  if (!Array.isArray(raw.categories) || !raw.categories.every(validCategory)) return { ok: false, error: '同步文件包含无效分类记录' };
  return { ok: true, data: raw as unknown as SyncPayload };
}
