import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

const script = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const origin = 'https://ledger.test';
it.each([
  [origin + '/app.js', true, 'basic', true, true],
  [origin + '/missing', false, 'basic', true, false],
  [origin + '/redirect', true, 'cors', true, false],
  ['https://other.test/icon', true, 'basic', false, false],
  [origin + '/api/sync', true, 'basic', false, false],
])('GET %s，ok=%s，type=%s', async (url, ok, type, handled, cached) => {
  const listeners = {};
  const put = vi.fn();
  const response = { ok, type, clone: () => ({}) };
  runInNewContext(script, {
    URL, self: { location: { origin }, addEventListener: (name, fn) => { listeners[name] = fn; } },
    fetch: async () => response, caches: { open: async () => ({ put }) },
  });
  const respondWith = vi.fn();
  const writes = [];
  listeners.fetch({ request: { url, method: 'GET' }, respondWith, waitUntil: promise => writes.push(promise) });
  if (handled) expect(await respondWith.mock.calls[0][0]).toBe(response);
  else expect(respondWith).not.toHaveBeenCalled();
  await Promise.all(writes);
  expect(put).toHaveBeenCalledTimes(cached ? 1 : 0);
});

it('子路径部署（/pocket-ledger/）时正确预缓存并在断网导航时回退到子路径 index.html', async () => {
  const listeners = {};
  const stored = new Map();
  const pageOrigin = 'https://coorch.github.io';
  runInNewContext(script, {
    URL,
    Request,
    Response,
    self: {
      ledgerBuild: { version: 'sub1', base: '/pocket-ledger/', assets: ['/pocket-ledger/assets/app.js'] },
      location: { origin: pageOrigin, href: `${pageOrigin}/pocket-ledger/sw.js` },
      skipWaiting: () => Promise.resolve(),
      addEventListener: (name, fn) => { listeners[name] = fn; },
    },
    fetch: async () => { throw new Error('offline'); },
    caches: {
      open: async () => ({
        addAll: async requests => {
          for (const req of requests) stored.set(req.url, { url: req.url });
        },
      }),
      match: async key => stored.get(typeof key === 'string' ? key : key.url),
    },
  });
  let installPromise;
  listeners.install({ waitUntil: p => { installPromise = p; } });
  await installPromise;
  expect(stored.has(`${pageOrigin}/pocket-ledger/index.html`)).toBe(true);
  expect(stored.has(`${pageOrigin}/pocket-ledger/assets/app.js`)).toBe(true);

  const respondWith = vi.fn();
  listeners.fetch({
    request: { url: `${pageOrigin}/pocket-ledger/stats`, method: 'GET', mode: 'navigate' },
    respondWith,
    waitUntil: () => {},
  });
  const fallback = await respondWith.mock.calls[0][0];
  expect(fallback).toEqual({ url: `${pageOrigin}/pocket-ledger/index.html` });
});
