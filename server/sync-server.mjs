import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const EMPTY = () => ({ schemaVersion: 1, exportedAt: new Date(0).toISOString(), deviceId: 'sync-server', transactions: [], categories: [] });
const MAX_BODY = 10 * 1024 * 1024;
function compare(a, b) { const at = Date.parse(a), bt = Date.parse(b); return Number.isNaN(at) || Number.isNaN(bt) ? a.localeCompare(b) : at - bt; }
function mergeList(local, remote) {
  const map = new Map(local.map(x => [x.id, x])); let added = 0, updated = 0, skipped = 0;
  for (const item of remote) {
    const old = map.get(item.id);
    if (!old) { map.set(item.id, item); added++; }
    else if (compare(item.updatedAt, old.updatedAt) > 0 || (compare(item.updatedAt, old.updatedAt) === 0 && item.deletedAt !== null && old.deletedAt === null)) { map.set(item.id, item); updated++; }
    else skipped++;
  }
  return { records: [...map.values()].sort((a, b) => a.id.localeCompare(b.id)), added, updated, skipped };
}
export function mergePayloads(server, client) {
  const tx = mergeList(server.transactions, client.transactions), cat = mergeList(server.categories, client.categories);
  return { payload: { schemaVersion: 1, exportedAt: new Date().toISOString(), deviceId: 'sync-server', transactions: tx.records, categories: cat.records }, stats: { txAdded: tx.added, txUpdated: tx.updated, txSkipped: tx.skipped, catAdded: cat.added, catUpdated: cat.updated, catSkipped: cat.skipped } };
}
const isType = value => value === 'expense' || value === 'income';
function validTransaction(v) {
  return v && typeof v === 'object' && typeof v.id === 'string' && isType(v.type) && Number.isSafeInteger(v.amountCents) && v.amountCents > 0 &&
    typeof v.categoryId === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.date) && typeof v.note === 'string' && typeof v.createdAt === 'string' &&
    typeof v.updatedAt === 'string' && (v.deletedAt === null || typeof v.deletedAt === 'string') && typeof v.deviceId === 'string';
}
function validCategory(v) {
  return v && typeof v === 'object' && typeof v.id === 'string' && typeof v.name === 'string' && isType(v.type) && typeof v.icon === 'string' &&
    /^#[0-9a-fA-F]{6}$/.test(v.color) && typeof v.isDefault === 'boolean' && typeof v.hidden === 'boolean' && Number.isInteger(v.sortOrder) &&
    typeof v.updatedAt === 'string' && (v.deletedAt === null || typeof v.deletedAt === 'string');
}
export function validatePayload(v) { return v && typeof v === 'object' && v.schemaVersion === 1 && typeof v.deviceId === 'string' && typeof v.exportedAt === 'string' && Array.isArray(v.transactions) && v.transactions.every(validTransaction) && Array.isArray(v.categories) && v.categories.every(validCategory); }
async function readPayload(file) { try { const raw = JSON.parse(await fs.readFile(file, 'utf8')); return validatePayload(raw) ? raw : EMPTY(); } catch (error) { if (error?.code === 'ENOENT') return EMPTY(); throw error; } }
async function atomicWrite(file, payload) { await fs.mkdir(path.dirname(file), { recursive: true }); const temp = `${file}.${process.pid}.${Date.now()}.tmp`; await fs.writeFile(temp, JSON.stringify(payload, null, 2), 'utf8'); await fs.rename(temp, file); }
function cors(res) { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization'); }
function json(res, status, body) { cors(res); res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); }
async function parseBody(req) { return new Promise((resolve, reject) => { let size = 0, body = '', settled = false; req.setEncoding('utf8'); req.on('data', chunk => { size += Buffer.byteLength(chunk); if (size > MAX_BODY && !settled) { settled = true; const error = new Error('请求体超过 10MB'); error.status = 413; reject(error); } else if (!settled) body += chunk; }); req.on('end', () => { if (settled) return; try { resolve(JSON.parse(body)); } catch { const error = new Error('请求体不是有效 JSON'); error.status = 400; reject(error); } }); req.on('error', reject); }); }

export function createSyncServer({ dataFile = process.env.DATA_FILE || path.resolve('data/ledger-sync.json'), secret = process.env.SYNC_SECRET || '' } = {}) {
  let writeQueue = Promise.resolve();
  return http.createServer(async (req, res) => {
    cors(res);
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (secret && req.headers.authorization !== `Bearer ${secret}`) { json(res, 401, { error: '未授权' }); return; }
    try {
      if (req.method === 'GET' && req.url === '/health') { const payload = await readPayload(dataFile); json(res, 200, { ok: true, updatedAt: payload.exportedAt, transactionCount: payload.transactions.filter(x => !x.deletedAt).length }); return; }
      if (req.method === 'GET' && req.url === '/api/sync') { json(res, 200, await readPayload(dataFile)); return; }
      if (req.method === 'POST' && req.url === '/api/sync') {
        const client = await parseBody(req); if (!validatePayload(client)) { json(res, 400, { error: '无效的同步数据' }); return; }
        let result; writeQueue = writeQueue.catch(() => undefined).then(async () => { result = mergePayloads(await readPayload(dataFile), client); await atomicWrite(dataFile, result.payload); }); await writeQueue;
        json(res, 200, result); return;
      }
      json(res, 404, { error: '接口不存在' });
    } catch (error) { if (!res.writableEnded) json(res, error.status || 500, { error: error.message || '服务器错误' }); }
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT) || 8787;
  createSyncServer().listen(port, '0.0.0.0', () => {
    console.log(`PocketLedger Sync Server 已启动：http://localhost:${port}`);
    for (const entries of Object.values(os.networkInterfaces())) for (const entry of entries ?? []) if (entry.family === 'IPv4' && !entry.internal) console.log(`局域网地址：http://${entry.address}:${port}`);
  });
}
