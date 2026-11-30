import { afterEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { createSyncServer, mergePayloads } from './sync-server.mjs';
const tx = (id, updatedAt, deletedAt = null) => ({
  id,
  type: 'expense',
  amountCents: 100,
  categoryId: 'c',
  date: '2026-11-30',
  note: '',
  createdAt: updatedAt,
  updatedAt,
  deletedAt,
  deviceId: 'd'
});
const payload = (transactions = []) => ({
  schemaVersion: 1,
  exportedAt: '2026-11-30T00:00:00Z',
  deviceId: 'd',
  transactions,
  categories: []
});
const dirs = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map(d => rm(d, {
    recursive: true,
    force: true
  })));
});
function call(server, {
  method = 'GET',
  url = '/health',
  headers = {},
  body = ''
} = {}) {
  return new Promise(resolve => {
    const req = new EventEmitter();
    Object.assign(req, {
      method,
      url,
      headers,
      pause() { },
      destroy() { }
    });
    const responseHeaders = {};
    const res = Object.assign(new EventEmitter(), {
      statusCode: 200,
      writableEnded: false,
      setHeader(k, v) {
        responseHeaders[k.toLowerCase()] = String(v);
      },
      writeHead(status, values = {}) {
        this.statusCode = status;
        for (const [k, v] of Object.entries(values)) this.setHeader(k, v);
      },
      end(value = '') {
        this.writableEnded = true;
        this.emit('finish');
        resolve({
          status: this.statusCode,
          headers: responseHeaders,
          body: String(value)
        });
      }
    });
    server.emit('request', req, res);
    queueMicrotask(() => {
      if (body) req.emit('data', body);
      req.emit('end');
    });
  });
}
describe('sync server', () => {
  it('服务端 LWW 合并保留墓碑', () => {
    const result = mergePayloads(payload([tx('x', '2026-01-01T00:00:00Z')]), payload([tx('x', '2026-01-02T00:00:00Z', 'deleted'), tx('y', '2026-01-01T00:00:00Z')]));
    expect(result.payload.transactions).toHaveLength(2);
    expect(result.payload.transactions[0].deletedAt).toBe('deleted');
  });
  it('响应 health、鉴权、CORS 和同步接口并持久化', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'ledger-'));
    dirs.push(dir);
    const file = path.join(dir, 'data.json');
    const server = createSyncServer({
      dataFile: file,
      secret: 's'
    });
    expect((await call(server)).status).toBe(401);
    const headers = {
      authorization: 'Bearer s'
    };
    const health = await call(server, {
      url: '/health?probe=1', headers
    });
    expect(health.status).toBe(200);
    expect(health.headers['access-control-allow-origin']).toBe('*');
    const post = await call(server, {
      method: 'POST',
      url: '/api/sync?source=phone',
      headers,
      body: JSON.stringify(payload([tx('x', '2026-01-01T00:00:00Z')]))
    });
    expect(post.status).toBe(200);
    expect(JSON.parse(post.body).stats.txAdded).toBe(1);
    const get = await call(server, {
      url: '/api/sync?source=phone',
      headers
    });
    expect(JSON.parse(get.body).transactions).toHaveLength(1);
    expect(JSON.parse(await readFile(file, 'utf8')).transactions).toHaveLength(1);
  });
  it('拒绝非法载荷', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'ledger-'));
    dirs.push(dir);
    const server = createSyncServer({
      dataFile: path.join(dir, 'data.json')
    });
    const res = await call(server, {
      method: 'POST',
      url: '/api/sync?source=phone',
      body: '{}'
    });
    expect(res.status).toBe(400);
  });
});

it('流式请求超过 10 MiB 返回 413 并关闭连接', async () => {
  const server = createSyncServer({secret: ''});
  const result = await call(server, {method:'POST', url:'/api/sync', body:'x'.repeat(10 * 1024 * 1024 + 1)});
  expect(result.status).toBe(413);
  expect(result.headers.connection).toBe('close');
});

it('并发同步不丢失已确认的账单，每次返回各自的合并结果', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(),'ledger-'));
  dirs.push(dir);
  const file = path.join(dir, 'data.json');
  const server = createSyncServer({dataFile:file, secret:''});
  const ids = Array.from({length:12}, (_, i) => String(i));
  await Promise.all(ids.map(async id => {
    const body = JSON.stringify(payload([tx(id, '2026-11-30T12:00:00Z')]));
    const result = await call(server, {method:'POST', url:'/api/sync', body});
    expect(result.status).toBe(200);
    expect(JSON.parse(result.body).payload.transactions).toContainEqual(JSON.parse(body).transactions[0]);
  }));
  expect(JSON.parse(await readFile(file, 'utf8')).transactions.map(t => t.id).sort()).toEqual(ids.sort());
});

it('原子替换失败时清理临时文件，下个请求可继续写入', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ledger-'));
  dirs.push(dir);
  const server = createSyncServer({ dataFile: path.join(dir, 'data.json'), secret: '' });
  const request = { method: 'POST', url: '/api/sync', body: JSON.stringify(payload()) };
  const rename = vi.spyOn(fs, 'rename').mockRejectedValueOnce(new Error('write failure'));
  try {
    expect((await call(server, request)).status).toBe(500);
    expect(await readdir(dir)).toEqual([]);
    expect((await call(server, request)).status).toBe(200);
    expect(await readdir(dir)).toEqual(['data.json']);
    expect(rename.mock.calls[0][0]).not.toEqual(rename.mock.calls[1][0]);
  } finally {
    rename.mockRestore();
  }
});
