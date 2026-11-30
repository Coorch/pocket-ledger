import { describe, expect, it } from 'vitest';
import { mergeSyncPayloads, validateSyncPayload } from './syncMerge';
import type { SyncPayload, Transaction } from '../types/ledger';

const tx = (id: string, updatedAt: string, deletedAt: string | null = null): Transaction => ({ id, type: 'expense', amountCents: 100, categoryId: 'c', date: '2026-11-30', note: '', createdAt: updatedAt, updatedAt, deletedAt, deviceId: 'd' });
const payload = (transactions: Transaction[]): SyncPayload => ({ schemaVersion: 1, exportedAt: '2026-11-30T00:00:00.000Z', deviceId: 'd', transactions, categories: [] });
describe('sync merge', () => {
  it('按 ID 做 LWW 并统计', () => {
    const result = mergeSyncPayloads(payload([tx('same', '2026-01-01T00:00:00Z'), tx('local', '2026-02-01T00:00:00Z')]), payload([tx('same', '2026-03-01T00:00:00Z'), tx('remote', '2026-01-01T00:00:00Z')]));
    expect(result.payload.transactions.map(t => t.id)).toEqual(['local', 'remote', 'same']);
    expect(result.stats).toMatchObject({ txAdded: 1, txUpdated: 1, txSkipped: 0 });
  });
  it('相同时间戳墓碑优先，非法时间回退字符串比较', () => {
    const result = mergeSyncPayloads(payload([tx('x', 'same')]), payload([tx('x', 'same', 'deleted')]));
    expect(result.payload.transactions[0].deletedAt).toBe('deleted');
    expect(mergeSyncPayloads(payload([tx('x', 'a')]), payload([tx('x', 'b')])).payload.transactions[0].updatedAt).toBe('b');
  });
  it('严格校验同步载荷', () => {
    expect(validateSyncPayload(payload([])).ok).toBe(true);
    expect(validateSyncPayload({ schemaVersion: 2 }).ok).toBe(false);
    expect(validateSyncPayload({ ...payload([]), transactions: [{ id: 'bad' }] }).ok).toBe(false);
  });
});
