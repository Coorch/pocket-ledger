import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyMergedPayload, clearAllData, createSyncPayload, getAllCategories, getAllTransactions, putTransaction, resetDatabaseConnectionForTests, seedDemoData, softDeleteTransaction, DB_NAME } from './db';
import type { Transaction } from '../types/ledger';

async function deleteDb(){resetDatabaseConnectionForTests();await new Promise<void>((resolve,reject)=>{const r=indexedDB.deleteDatabase(DB_NAME);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error);r.onblocked=()=>resolve()})}
describe('IndexedDB',()=>{
  beforeEach(deleteDb);
  it('首次初始化默认分类并完成 CRUD/软删除',async()=>{
    expect(await getAllCategories()).toHaveLength(16);
    const row:Transaction={id:'x',type:'expense',amountCents:100,categoryId:'expense-food',date:'2026-11-30',note:'n',createdAt:'2026-11-30T00:00:00Z',updatedAt:'2026-11-30T00:00:00Z',deletedAt:null,deviceId:'d'};
    await putTransaction(row); expect(await getAllTransactions()).toHaveLength(1); await softDeleteTransaction('x','2026-12-01T00:00:00Z'); expect((await getAllTransactions())[0].deletedAt).toBeTruthy();
  });
  it('批量应用载荷、seed 演示数据与清空',async()=>{
    const p=await createSyncPayload('d'); await applyMergedPayload({...p,transactions:[]}); const count=await seedDemoData('d'); expect(count).toBeGreaterThan(45); expect(await seedDemoData('d')).toBe(0);
    await clearAllData(); expect(await getAllTransactions()).toHaveLength(0); expect(await getAllCategories()).toHaveLength(16);
  });
});
