import { generateId } from '../domain/id';
import { createDefaultCategories } from '../domain/defaultCategories';
import { formatLocalDate } from '../domain/date';
import type { Category, SyncPayload, Transaction } from '../types/ledger';

export const DB_NAME = 'pocket-ledger-db';
const DB_VERSION = 1;
let dbPromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => {
      const db = request.result;
      const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
      txStore.createIndex('date', 'date');
      txStore.createIndex('updatedAt', 'updatedAt');
      const catStore = db.createObjectStore('categories', { keyPath: 'id' });
      createDefaultCategories().forEach(category => catStore.add(category));
    };
    request.onsuccess = () => resolve(request.result);
  });
  return dbPromise;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> { return new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
async function store(name: 'transactions' | 'categories', mode: IDBTransactionMode = 'readonly') { const db = await openDatabase(); return db.transaction(name, mode).objectStore(name); }
export async function getAllTransactions(): Promise<Transaction[]> { return requestResult((await store('transactions')).getAll()); }
export async function getAllCategories(): Promise<Category[]> { return requestResult((await store('categories')).getAll()); }
export async function putTransaction(value: Transaction): Promise<void> { await requestResult((await store('transactions', 'readwrite')).put(value)); }
export async function putCategory(value: Category): Promise<void> { await requestResult((await store('categories', 'readwrite')).put(value)); }
export async function getTransaction(id: string): Promise<Transaction | undefined> { return requestResult((await store('transactions')).get(id)); }
export async function getCategory(id: string): Promise<Category | undefined> { return requestResult((await store('categories')).get(id)); }
export async function softDeleteTransaction(id: string, timestamp = new Date().toISOString()): Promise<void> { const tx = await getTransaction(id); if (tx) await putTransaction({ ...tx, deletedAt: timestamp, updatedAt: timestamp }); }
export async function softDeleteCategory(id: string, timestamp = new Date().toISOString()): Promise<void> { const cat = await getCategory(id); if (cat) await putCategory({ ...cat, deletedAt: timestamp, updatedAt: timestamp }); }

export async function createSyncPayload(deviceId: string): Promise<SyncPayload> {
  return { schemaVersion: 1, exportedAt: new Date().toISOString(), deviceId, transactions: await getAllTransactions(), categories: await getAllCategories() };
}
export async function applyMergedPayload(payload: SyncPayload): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['transactions', 'categories'], 'readwrite');
    payload.transactions.forEach(v => tx.objectStore('transactions').put(v));
    payload.categories.forEach(v => tx.objectStore('categories').put(v));
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
  });
}
export async function clearAllData(): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['transactions', 'categories'], 'readwrite');
    tx.objectStore('transactions').clear(); tx.objectStore('categories').clear();
    createDefaultCategories().forEach(c => tx.objectStore('categories').put(c));
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
}
export function resetDatabaseConnectionForTests(): void { dbPromise?.then(db => db.close()).catch(() => undefined); dbPromise = null; }

const notes = ['午餐', '地铁通勤', '周末采购', '咖啡', '生活用品', '朋友聚餐', '线上课程', '打车', '水果', '电影票'];
export async function seedDemoData(deviceId: string): Promise<number> {
  const existing = await getAllTransactions();
  if (existing.some(t => t.deviceId === `demo-${deviceId}` && !t.deletedAt)) return 0;
  const now = new Date(); const rows: Transaction[] = [];
  for (let offset = 0; offset < 45; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const count = offset % 3 === 0 ? 3 : offset % 3 === 1 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const created = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 8 + i * 4).toISOString();
      const cats = ['expense-food', 'expense-transport', 'expense-shopping', 'expense-daily', 'expense-fun', 'expense-study'];
      rows.push({ id: generateId(), type: 'expense', amountCents: 900 + ((offset * 137 + i * 811) % 15000), categoryId: cats[(offset + i) % cats.length], date: formatLocalDate(date), note: notes[(offset + i) % notes.length], createdAt: created, updatedAt: created, deletedAt: null, deviceId: `demo-${deviceId}` });
    }
    if (offset === 2 || offset === 33) rows.push({ id: generateId(), type: 'income', amountCents: offset === 2 ? 1850000 : 320000, categoryId: offset === 2 ? 'income-salary' : 'income-parttime', date: formatLocalDate(date), note: offset === 2 ? '本月工资' : '项目兼职', createdAt: date.toISOString(), updatedAt: date.toISOString(), deletedAt: null, deviceId: `demo-${deviceId}` });
  }
  const payload: SyncPayload = { schemaVersion: 1, exportedAt: new Date().toISOString(), deviceId, transactions: rows, categories: [] };
  await applyMergedPayload(payload); return rows.length;
}
