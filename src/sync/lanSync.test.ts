import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
import { getAllTransactions, putTransaction } from '../storage/db';
import type { Transaction, SyncPayload } from '../types/ledger';
import { syncWithLan } from './lanSync';

afterEach(() => vi.unstubAllGlobals());
it('返回本地拉取统计，并单独保留服务端合并统计', async () => {
  const original: Transaction = {
    id: 'existing', type: 'income', amountCents: 150, categoryId: 'income-salary',
    date: '2026-11-01', note: '', deviceId: 'phone', createdAt: '2026-11-01',
    updatedAt: '2026-11-01', deletedAt: null,
  };
  await putTransaction(original);
  const remoteStats = { txAdded: 0, txUpdated: 0, txSkipped: 1, catAdded: 0, catUpdated: 0, catSkipped: 16 };
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const payload: SyncPayload = JSON.parse(String(init.body));
    payload.transactions = [{ ...original, updatedAt: '2026-11-02', amountCents: 250 }, { ...original, id: 'new' }];
    return Response.json({ payload, stats: remoteStats });
  });
  const result = await syncWithLan('http://localhost', '', 'phone');
  expect(result.stats).toMatchObject({ txAdded: 1, txUpdated: 1 });
  expect(result.remoteStats).toEqual(remoteStats);
  expect(await getAllTransactions()).toContainEqual(expect.objectContaining({ id: 'existing', amountCents: 250 }));
  expect(await getAllTransactions()).toHaveLength(2);
});
